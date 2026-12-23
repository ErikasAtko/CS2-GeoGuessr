using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Exceptions;
using CS2_GEO.Game;
using CS2_GEO.Hubs;
using CS2_GEO.Observability;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// The round clock: the first guess shortens it, a late guess is refused, and a round whose time is up closes for
// everyone. The match is a plain object and the clock is fake, so every second is exact.
public class MatchRoundServiceTests
{
    private const int MatchId = 7;
    private const int LobbyId = 3;
    private const int Alice = 1;
    private const int Bob = 2;

    private static readonly DateTime _start = new(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);

    private readonly FakeTimeProvider _time = new(_start);
    private readonly ConnectionRegistry _connections = new();
    private readonly IMatchRepository _matches = Substitute.For<IMatchRepository>();
    private readonly IMatchNotifier _notifier = Substitute.For<IMatchNotifier>();
    private readonly IRoundDeadlines _deadlines = Substitute.For<IRoundDeadlines>();
    private readonly Match _match;
    private readonly MatchRoundService _service;

    public MatchRoundServiceTests()
    {
        var map = new Map { Code = "de_dust2", SizeUnits = 4500 };
        _match = new Match
        {
            Id = MatchId,
            LobbyId = LobbyId,
            Lobby = new Lobby { Id = LobbyId },
            Rounds =
            [
                Round(1, map, deadline: _start.AddSeconds(60)),
                Round(2, map, deadline: null),
            ],
            Participants = [Participant(Alice), Participant(Bob)],
        };

        _matches.GetLobbyIdAsync(MatchId, Arg.Any<CancellationToken>()).Returns(LobbyId);
        _matches.GetByIdAsync(MatchId, Arg.Any<CancellationToken>()).Returns(_match);
        _matches.AddGuessAsync(Arg.Any<PlayerGuess>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                var guess = call.Arg<PlayerGuess>();
                _match.Rounds.Single(r => r.Id == guess.MatchRoundId).Guesses.Add(guess);
                return Task.CompletedTask;
            });
        _matches.GetGuessesForRoundAsync(Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(call => _match.Rounds.Single(r => r.Id == call.Arg<int>()).Guesses.ToList());

        var calculator = Substitute.For<IScoreCalculator>();
        calculator.MaxScore.Returns(5000);
        calculator.Calculate(Arg.Any<Point>(), Arg.Any<Point>()).Returns(new GuessResult(new Point(0.5, 0.5), 0.1, 3000, ScoreTier.Great));

        _service = CreateService(calculator);

        _connections.Add("connection-alice", LobbyId, Alice);
        _connections.Add("connection-bob", LobbyId, Bob);
    }

    private MatchRoundService CreateService(IScoreCalculator calculator) =>
        new(
            _matches,
            calculator,
            Substitute.For<IScoreTierClassifier>(),
            new LobbyGate(),
            _connections,
            _notifier,
            Substitute.For<IGameActivityMetrics>(),
            _deadlines,
            new RoundClock(Options.Create(new MatchOptions
            {
                RoundDuration = TimeSpan.FromSeconds(60),
                TimeAfterFirstGuess = TimeSpan.FromSeconds(15),
                ResultsShownFor = TimeSpan.FromSeconds(5),
                LateGuessGrace = TimeSpan.FromSeconds(2),
            })),
            _time,
            NullLogger<MatchRoundService>.Instance);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private MatchRound FirstRound => _match.Rounds[0];

    [Fact]
    public async Task Guess_TheFirstOne_LeavesEveryoneElse15Seconds()
    {
        Advance(seconds: 10);

        await GuessAsync(Alice);

        Assert.Equal(_start.AddSeconds(25), FirstRound.Deadline);
        _deadlines.Received(1).RoundEndsAt(MatchId, 1, _start.AddSeconds(25));
        await _notifier.Received(1).PlayerGuessedAsync(LobbyId, new PlayerGuessedDto(1, Alice, 15_000));
    }

    // Shortening to 15 seconds would give more time here, and the round can never run longer than its minute.
    [Fact]
    public async Task Guess_TheFirstOneNearTheEnd_KeepsTheOriginalDeadline()
    {
        Advance(seconds: 50);

        await GuessAsync(Alice);

        Assert.Equal(_start.AddSeconds(60), FirstRound.Deadline);
        _deadlines.DidNotReceiveWithAnyArgs().RoundEndsAt(default, default, default);
        await _notifier.Received(1).PlayerGuessedAsync(LobbyId, new PlayerGuessedDto(1, Alice, 10_000));
    }

    // The browser sends a placed pin when its clock runs out; that request may land a moment after the deadline.
    [Fact]
    public async Task Guess_JustAfterTheDeadline_StillCounts()
    {
        Advance(seconds: 61.9);

        var result = await GuessAsync(Alice);

        Assert.Null(result.Error);
        Assert.Single(FirstRound.Guesses);
    }

    // The late guess closes the round itself, so it can't stay open if its own wait never closed it.
    [Fact]
    public async Task Guess_OnceTheGraceIsOver_IsRefusedAndClosesTheRound()
    {
        Advance(seconds: 62);

        await Assert.ThrowsAsync<RoundClosedException>(() => GuessAsync(Alice));
        Assert.Empty(FirstRound.Guesses);
        Assert.NotNull(FirstRound.CompletedAt);
        await _notifier.Received(1).RoundCompletedAsync(LobbyId, Arg.Is<RoundCompletedDto>(r => r.RoundNumber == 1));
    }

    [Fact]
    public async Task CloseExpired_SomeoneNeverGuessed_ClosesTheRoundWithoutThemAndStartsTheNextOnesClock()
    {
        Advance(seconds: 10);
        await GuessAsync(Alice);
        Advance(seconds: 17); // 15 seconds after Alice's guess, plus the grace

        await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        var now = _start.AddSeconds(27);
        Assert.Equal(now, FirstRound.CompletedAt);
        Assert.Equal(now.AddSeconds(65), _match.Rounds[1].Deadline);
        _deadlines.Received(1).RoundEndsAt(MatchId, 2, now.AddSeconds(65));
        await _notifier.Received(1).RoundCompletedAsync(LobbyId, Arg.Is<RoundCompletedDto>(r =>
            r.RoundNumber == 1 && r.Results.Single().PlayerId == Alice && r.NextRoundTimeLeftMs == 65_000));
    }

    // The issue this covers: a round used to stay open until someone guessed, however long that took.
    [Fact]
    public async Task CloseExpired_NobodyGuessed_ClosesTheRoundAnyway()
    {
        Advance(seconds: 62);

        await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        Assert.NotNull(FirstRound.CompletedAt);
        await _notifier.Received(1).RoundCompletedAsync(LobbyId, Arg.Is<RoundCompletedDto>(r => r.Results.Count == 0));
    }

    // The wait for the original minute still fires after the first guess moved the deadline; it must not close
    // the round a second time or close the next one.
    [Fact]
    public async Task CloseExpired_RoundAlreadyClosed_DoesNothing()
    {
        await GuessAsync(Alice);
        await GuessAsync(Bob);
        _notifier.ClearReceivedCalls();
        Advance(seconds: 62);

        await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        await _notifier.DidNotReceiveWithAnyArgs().RoundCompletedAsync(default, default!);
        Assert.Null(_match.Rounds[1].CompletedAt);
    }

    [Fact]
    public async Task CloseExpired_WithinTheGrace_LeavesTheRoundOpen()
    {
        Advance(seconds: 61.9);

        var stillOpenUntil = await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        Assert.Null(FirstRound.CompletedAt);
        Assert.Equal(_start.AddSeconds(60), stillOpenUntil);
    }

    [Fact]
    public async Task CloseExpired_LastRound_FinishesTheMatch()
    {
        _match.Rounds.RemoveAt(1);
        Advance(seconds: 62);

        await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        Assert.Equal(MatchStatus.Finished, _match.Status);
        await _notifier.Received(1).RoundCompletedAsync(LobbyId, Arg.Is<RoundCompletedDto>(r => r.NextRound == null && r.NextRoundTimeLeftMs == null));
        await _notifier.ReceivedWithAnyArgs(1).MatchFinishedAsync(default, default!);
    }

    // Otherwise a match everyone left would play itself to the end and count as finished.
    [Fact]
    public async Task CloseExpired_NobodyOnline_KeepsTheRoundOpenAndIsTriedAgain()
    {
        EveryoneLeaves();
        Advance(seconds: 62);

        var tryAgainFrom = await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1);

        Assert.Equal(_start.AddSeconds(62), tryAgainFrom);
        Assert.Null(FirstRound.CompletedAt);

        _connections.Add("connection-bob", LobbyId, Bob);
        Assert.Null(await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1));
        Assert.NotNull(FirstRound.CompletedAt);
    }

    // Bob goes while Alice's leaving is still being handled, as when both close their tabs together.
    [Fact]
    public async Task PlayerLeft_TheLastOtherOneLeavesMeanwhile_DoesNotFinishTheMatch()
    {
        _match.Rounds.RemoveAt(1);
        await GuessAsync(Alice);
        _connections.Remove("connection-alice");
        _matches.GetInProgressByLobbyIdAsync(LobbyId, Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _connections.Remove("connection-bob");
            return _match;
        });

        await _service.HandlePlayerLeftAsync(LobbyId);

        Assert.Null(FirstRound.CompletedAt);
        Assert.Equal(MatchStatus.InProgress, _match.Status);
    }

    // The match can be deleted while a guess or a round's end waits for the lobby's lock.
    [Fact]
    public async Task MatchDeletedInTheMeantime_GuessIsRefusedAndNothingIsLeftToClose()
    {
        _matches.GetByIdAsync(MatchId, Arg.Any<CancellationToken>()).Returns((Match?)null);

        Assert.Equal(SubmitGuessError.MatchNotFound, (await GuessAsync(Alice)).Error);
        Assert.Null(await _service.CloseExpiredRoundAsync(MatchId, roundNumber: 1));
    }

    [Theory]
    [InlineData(0, 5000)]
    [InlineData(1, 2500)]
    public async Task Guess_OnTheWrongFloor_KeepsHalfTheScore(int guessFloor, int score)
    {
        var service = CreateService(RealScoring.Calculator());

        var result = await service.SubmitGuessAsync(MatchId, Alice, roundNumber: 1, new Point(0.5, 0.5, guessFloor), Cancellation);

        Assert.Equal(score, result.Ack!.Score);
        Assert.Equal((guessFloor, score), (FirstRound.Guesses.Single().Floor, FirstRound.Guesses.Single().Score));
    }

    private Task<SubmitGuessResult> GuessAsync(int playerId) =>
        _service.SubmitGuessAsync(MatchId, playerId, roundNumber: 1, new Point(0.5, 0.5), Cancellation);

    private void EveryoneLeaves()
    {
        _connections.Remove("connection-alice");
        _connections.Remove("connection-bob");
    }

    private void Advance(double seconds) => _time.Advance(TimeSpan.FromSeconds(seconds));

    private static MatchRound Round(int number, Map map, DateTime? deadline) => new()
    {
        Id = 100 + number,
        MatchId = MatchId,
        RoundNumber = number,
        Location = new Location { Id = number, Map = map, ImageUrl = $"/{number}.jpg", X = 0.5, Y = 0.5 },
        Deadline = deadline,
    };

    private static MatchParticipant Participant(int playerId) => new()
    {
        PlayerId = playerId,
        Player = new Player { Id = playerId, Nickname = $"Player {playerId}" },
    };
}
