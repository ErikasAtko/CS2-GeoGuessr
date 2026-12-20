using CS2_GEO.Data.Repositories;
using CS2_GEO.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// When a round's wait fires. Whether the round then really closes is MatchRoundService's call (see
// MatchRoundServiceTests); here it is a stub that records being asked.
public sealed class RoundDeadlinesTests : IDisposable
{
    private const int MatchId = 7;

    private static readonly DateTime _start = new(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);
    private static readonly TimeSpan _timeout = TimeSpan.FromSeconds(5);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly FakeTimeProvider _time = new(_start);
    private readonly IMatchRoundService _rounds = Substitute.For<IMatchRoundService>();
    private readonly IMatchRepository _matches = Substitute.For<IMatchRepository>();
    private readonly ServiceProvider _services;
    private readonly RoundDeadlines _deadlines;

    public RoundDeadlinesTests()
    {
        _matches.GetRunningRoundDeadlinesAsync(Arg.Any<CancellationToken>()).Returns([]);
        _services = new ServiceCollection()
            .AddSingleton(_rounds)
            .AddSingleton(_matches)
            .BuildServiceProvider();
        _deadlines = new RoundDeadlines(
            _services.GetRequiredService<IServiceScopeFactory>(),
            new RoundClock(Options.Create(new MatchOptions { LateGuessGrace = TimeSpan.FromSeconds(2) })),
            Options.Create(new MatchOptions { RoundCloseRetryDelay = TimeSpan.FromSeconds(3) }),
            Substitute.For<IHostApplicationLifetime>(),
            _time,
            NullLogger<RoundDeadlines>.Instance);
    }

    [Fact]
    public async Task RoundEndsAt_ClosesTheRoundOnceTheGraceAfterTheDeadlineIsOver()
    {
        _deadlines.RoundEndsAt(MatchId, 1, _start.AddSeconds(60));

        Advance(seconds: 61.9);
        Assert.Empty(_rounds.ReceivedCalls());

        Advance(seconds: 0.1);
        await WaitForCloseAsync(roundNumber: 1);
    }

    // A deadline already behind us, e.g. a round resumed after a long restart, is closed straight away.
    [Fact]
    public async Task RoundEndsAt_DeadlineAlreadyPassed_ClosesAtOnce()
    {
        _deadlines.RoundEndsAt(MatchId, 1, _start.AddSeconds(-30));

        await WaitForCloseAsync(roundNumber: 1);
    }

    [Fact]
    public async Task Start_ResumesTheRoundsThatWereRunningBeforeARestart()
    {
        _matches.GetRunningRoundDeadlinesAsync(Arg.Any<CancellationToken>()).Returns([new RoundDeadline(MatchId, 3, _start.AddSeconds(20))]);

        await _deadlines.StartAsync(Cancellation);
        Advance(seconds: 22);

        await WaitForCloseAsync(roundNumber: 3);
    }

    // Nobody awaits the wait, so a failure in it has to end there.
    [Fact]
    public async Task RoundEndsAt_ClosingFails_LaterRoundsStillClose()
    {
        _rounds.CloseExpiredRoundAsync(MatchId, 1).Returns(Task.FromException<DateTime?>(new InvalidOperationException("The database is down")));

        _deadlines.RoundEndsAt(MatchId, 1, _start);
        _deadlines.RoundEndsAt(MatchId, 2, _start.AddSeconds(10));
        Advance(seconds: 12);

        await WaitForCloseAsync(roundNumber: 2);
    }

    // A timer can fire a moment early; the round then still isn't due, and the wait goes on until it is.
    [Fact]
    public async Task RoundEndsAt_RoundNotDueYetWhenTheWaitEnds_TriesAgainOnceItIs()
    {
        _rounds.CloseExpiredRoundAsync(MatchId, 1).Returns(Task.FromResult<DateTime?>(_start.AddSeconds(61)), Task.FromResult<DateTime?>(null));

        _deadlines.RoundEndsAt(MatchId, 1, _start.AddSeconds(60));
        Advance(seconds: 62);
        await WaitForCloseAsync(roundNumber: 1);

        Advance(seconds: 0.9);
        await WaitForCloseAsync(roundNumber: 1);
        Advance(seconds: 0.1);
        await WaitForCloseAsync(roundNumber: 1, times: 2);
    }

    // A failed close (the database briefly down) is tried again after a short delay instead of leaving the round open.
    [Fact]
    public async Task RoundEndsAt_ClosingFails_TriesAgainAfterTheRetryDelay()
    {
        _rounds.CloseExpiredRoundAsync(MatchId, 1).Returns(
            Task.FromException<DateTime?>(new InvalidOperationException("The database is down")),
            Task.FromResult<DateTime?>(null));

        _deadlines.RoundEndsAt(MatchId, 1, _start);
        Advance(seconds: 2);
        await WaitForCloseAsync(roundNumber: 1);

        Advance(seconds: 3);
        await WaitForCloseAsync(roundNumber: 1, times: 2);
    }

    private void Advance(double seconds) => _time.Advance(TimeSpan.FromSeconds(seconds));

    // The close runs on another thread, a moment after the clock has moved.
    private async Task WaitForCloseAsync(int roundNumber, int times = 1)
    {
        var deadline = DateTime.UtcNow + _timeout;
        while (CloseCalls(roundNumber) < times && DateTime.UtcNow < deadline)
            await Task.Delay(10, Cancellation);

        await _rounds.Received(times).CloseExpiredRoundAsync(MatchId, roundNumber);
    }

    private int CloseCalls(int roundNumber) =>
        _rounds.ReceivedCalls().Count(call => call.GetArguments() is [MatchId, int number] && number == roundNumber);

    public void Dispose()
    {
        _deadlines.Dispose();
        _services.Dispose();
    }
}
