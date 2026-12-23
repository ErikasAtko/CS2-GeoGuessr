using System.Net;
using System.Net.Http.Json;
using CS2_GEO.Data;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace CS2_GEO.Tests.Integration;

// Whole matches with real hub connections: the REST actions, the round-completion rules in
// MatchService and MatchRoundService, LobbyGate under concurrent requests, and what each player is told over SignalR.
//
// SignalR delivers one connection's messages in the order they were sent, so once a later
// broadcast has arrived, every earlier one has too. That is how these tests check that something
// happened exactly once without sleeping and hoping.
public class MultiplayerMatchTests(Cs2GeoApiFactory factory) : IAsyncDisposable
{
    private readonly List<TestPlayer> _players = [];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private async Task<TestPlayer> PlayerAsync(string nickname)
    {
        var player = await TestPlayer.CreateAsync(factory, nickname);
        _players.Add(player);
        return player;
    }

    [Fact]
    public async Task JoinLobbyGroup_UnknownGuestToken_IsRejected()
    {
        var host = await PlayerAsync("Host");
        var lobby = await host.CreateLobbyAsync(rounds: 1);
        await using var connection = factory.CreateHubConnection();
        await connection.StartAsync(Cancellation);

        await Assert.ThrowsAsync<HubException>(() => connection.InvokeAsync("JoinLobbyGroup", lobby.Id, "not-a-token", Cancellation));
    }

    [Fact]
    public async Task Start_WithMapsChosen_DrawsEveryRoundFromThoseMaps()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var maps = (await alice.GetMapsAsync()).Take(2).ToList();
        var codes = maps.Select(m => m.Code).ToArray();
        var lobby = await alice.CreateLobbyAsync(rounds: maps.Sum(m => m.LocationCount));
        (await alice.ChangeMapsAsync(lobby.JoinCode, codes)).EnsureSuccessStatusCode();
        (await bob.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        (await bob.SetReadyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        (await alice.StartAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        using var scope = factory.Services.CreateScope();
        var match = await scope.ServiceProvider.GetRequiredService<IMatchRepository>().GetInProgressByLobbyIdAsync(lobby.Id, Cancellation);
        Assert.Equal(codes.Order(), match!.Rounds.Select(r => r.Location.Map.Code).Distinct().Order());
    }

    // Bob is online and hasn't guessed, so Alice's guess must not close the round. The proof is
    // that Bob can still guess it; a closed round would answer 409.
    [Fact]
    public async Task Guess_AnotherOnlinePlayerHasNotGuessedYet_RoundStaysOpenForThem()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);

        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        var bobsGuess = await bob.GuessAsync(match.MatchId, roundNumber: 1);

        Assert.Equal(HttpStatusCode.OK, bobsGuess.StatusCode);
        foreach (var player in new[] { alice, bob })
        {
            var completed = await player.WaitForAsync<RoundCompletedDto>("RoundCompleted");
            Assert.Equal(1, completed.RoundNumber);
            Assert.Equal(2, completed.Results.Count);
            Assert.Equal(2, completed.NextRound!.RoundNumber);
        }
    }

    [Fact]
    public async Task Guess_TellsTheOthersWhoGuessed_AndAReloadMidRoundKnowsWhoButNotTheirScore()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        using var scope = factory.Services.CreateScope();
        var stored = await scope.ServiceProvider.GetRequiredService<IMatchRepository>().GetInProgressByLobbyIdAsync(match.LobbyId, Cancellation);
        var location = stored!.Rounds.Single(r => r.RoundNumber == 1).Location;

        var guess = await alice.GuessAsync(match.MatchId, 1, location.X, location.Y);

        var guessed = await bob.WaitForAsync<PlayerGuessedDto>("PlayerGuessed");
        var resumed = (await (await bob.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Match!;
        Assert.True((await guess.Content.ReadFromJsonAsync<SubmitGuessAckDto>(Cancellation))!.Score > 0);
        Assert.Equal((1, alice.Id), (guessed.RoundNumber, guessed.PlayerId));
        Assert.Equal(1, resumed.Round.RoundNumber);
        Assert.Equal([alice.Id], resumed.GuessedPlayerIds);
        Assert.All(resumed.Standings, s => Assert.Equal(0, s.TotalScore));
    }

    // The round has a minute at most, and the first guess leaves everyone else 15 seconds. Checked with some
    // slack for how long the test's own requests take.
    [Fact]
    public async Task Guess_TheFirstOne_ShortensTheRoundForEveryone_AndAReloadGetsTheShorterTime()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        Assert.InRange(match.RoundTimeLeftMs!.Value, 50_000, 60_000);
        Assert.Equal(60_000, match.RoundDurationMs);

        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();

        var guessed = await bob.WaitForAsync<PlayerGuessedDto>("PlayerGuessed");
        var resumed = (await (await bob.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Match!;
        Assert.InRange(guessed.RoundTimeLeftMs!.Value, 5_000, 15_000);
        Assert.InRange(resumed.RoundTimeLeftMs!.Value, 5_000, guessed.RoundTimeLeftMs.Value);
        Assert.Equal(60_000, resumed.RoundDurationMs);
    }

    // The next round's clock includes the time its results are shown first.
    [Fact]
    public async Task RoundCompleted_TellsHowLongTheNextRoundHas()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);

        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();

        var completed = await alice.WaitForAsync<RoundCompletedDto>("RoundCompleted");
        Assert.InRange(completed.NextRoundTimeLeftMs!.Value, 55_000, 65_000);
    }

    [Fact]
    public async Task RoundCompleted_CarriesTotalsTiersAndNextMap_AndAReloadGetsTheSameTotals()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        var alicesGuess = await alice.GuessAsync(match.MatchId, 1, 0.2, 0.2);
        var bobsGuess = await bob.GuessAsync(match.MatchId, 1, 0.8, 0.8);
        var alicesScore = (await alicesGuess.Content.ReadFromJsonAsync<SubmitGuessAckDto>(Cancellation))!.Score;
        var bobsScore = (await bobsGuess.Content.ReadFromJsonAsync<SubmitGuessAckDto>(Cancellation))!.Score;

        var completed = await alice.WaitForAsync<RoundCompletedDto>("RoundCompleted");
        var resumed = (await (await bob.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Match!;

        using var scope = factory.Services.CreateScope();
        var stored = await scope.ServiceProvider.GetRequiredService<IMatchRepository>().GetInProgressByLobbyIdAsync(match.LobbyId, Cancellation);
        Assert.Equal(stored!.Rounds.Single(r => r.RoundNumber == 2).Location.Map.Code, completed.NextRound!.MapCode);
        var expected = new Dictionary<int, int> { [alice.Id] = alicesScore, [bob.Id] = bobsScore };
        Assert.Equal(expected, completed.Standings.ToDictionary(s => s.PlayerId, s => s.TotalScore));
        Assert.Equal(expected, resumed.Standings.ToDictionary(s => s.PlayerId, s => s.TotalScore));
        var tiers = scope.ServiceProvider.GetRequiredService<IScoreTierClassifier>();
        Assert.All(completed.Results, r => Assert.Equal(tiers.Classify(r.Score).ToString(), r.Tier));
        Assert.Equal(scope.ServiceProvider.GetRequiredService<IScoreCalculator>().MaxScore, completed.MaxScore);
    }

    [Fact]
    public async Task Guess_SameRoundTwice_Returns400()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();

        var again = await alice.GuessAsync(match.MatchId, roundNumber: 1);

        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
    }

    // A client that missed the RoundCompleted broadcast still shows the old round. Its guess must be
    // rejected, not scored against the round that is open now.
    [Fact]
    public async Task Guess_ForARoundThatAlreadyClosed_Returns409()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();

        var late = await alice.GuessAsync(match.MatchId, roundNumber: 1);

        Assert.Equal(HttpStatusCode.Conflict, late.StatusCode);
    }

    // Both players send the last guess of a round at the same moment, every round. Without the lobby
    // lock both requests could see "everyone has guessed" and close the round (and the match) twice.
    // A race doesn't happen on every run, which is why all five rounds race.
    [Fact]
    public async Task Guess_BothPlayersAtTheSameMoment_EachRoundCompletesOnce()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 5, bob);

        for (var round = 1; round <= match.TotalRounds; round++)
        {
            var responses = await Task.WhenAll(
                alice.GuessAsync(match.MatchId, round, 0.2, 0.2),
                bob.GuessAsync(match.MatchId, round, 0.8, 0.8));
            Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        }

        foreach (var player in new[] { alice, bob })
        {
            // MatchFinished is the last broadcast of the match, so everything before it has arrived.
            var summary = await player.WaitForAsync<MatchSummaryDto>("MatchFinished");
            Assert.Equal([1, 2, 3, 4, 5], player.Received<RoundCompletedDto>("RoundCompleted").Select(r => r.RoundNumber));
            Assert.All(summary.Rounds, r => Assert.Equal(2, r.Results.Count));
            Assert.Single(player.Received<MatchSummaryDto>("MatchFinished"));
        }
    }

    // Bob closes his tab while Alice waits for him. The round closes without him, the match finishes,
    // and the last round's results reach Alice before the final standings, which repeat every round.
    [Fact]
    public async Task PlayerLeaves_WhileOthersWaitForThem_RoundAndMatchFinishWithoutThem()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);
        var guess = await alice.GuessAsync(match.MatchId, roundNumber: 1);
        var alicesScore = (await guess.Content.ReadFromJsonAsync<SubmitGuessAckDto>(Cancellation))!.Score;

        await bob.LeaveAsync();

        var round = await alice.WaitForAsync<RoundCompletedDto>("RoundCompleted");
        var summary = await alice.WaitForAsync<MatchSummaryDto>("MatchFinished");
        var standings = summary.Standings;
        Assert.Null(round.NextRound);
        Assert.Equal(alice.Id, Assert.Single(round.Results).PlayerId);
        Assert.Equal(["MatchStarted", "PlayerGuessed", "RoundCompleted", "MatchFinished"], alice.EventNames);
        Assert.Equal(alicesScore, standings.Single(s => s.PlayerId == alice.Id).TotalScore);
        Assert.Equal(0, standings.Single(s => s.PlayerId == bob.Id).TotalScore);
        Assert.Equal(alicesScore > 0 ? 1 : 0, standings.Single(s => s.PlayerId == alice.Id).RoundsWon);
        Assert.Equal(0, standings.Single(s => s.PlayerId == bob.Id).RoundsWon);
        var summarized = Assert.Single(summary.Rounds);
        Assert.Equal(match.Round, summarized.Round);
        Assert.Equal((round.ActualX, round.ActualY), (summarized.ActualX, summarized.ActualY));
        Assert.Equal(round.Results, summarized.Results);
        using var scope = factory.Services.CreateScope();
        Assert.Equal(scope.ServiceProvider.GetRequiredService<IScoreCalculator>().MaxScore, summary.MaxPossibleScore);
    }

    // Bob's connection drops in the last round, so he never hears that the match ended. Asking for it must give
    // him exactly what Alice was told.
    [Fact]
    public async Task Summary_ForAPlayerWhoMissedTheEnd_IsWhatTheOthersWereSent()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);
        await bob.LeaveAsync();
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        var sent = await alice.WaitForAsync<MatchSummaryDto>("MatchFinished");

        var response = await bob.GetSummaryAsync(match.MatchId);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(bob.Received<MatchSummaryDto>("MatchFinished"));
        Assert.Equivalent(sent, await response.Content.ReadFromJsonAsync<MatchSummaryDto>(Cancellation), strict: true);
    }

    // Alice has guessed the only round when both leave, so finishing it without Bob would have ended the match and
    // given her a win.
    [Fact]
    public async Task EveryoneLeaves_LobbyClosesAndTheMatchIsNotSaved()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();

        await EveryoneLeavesAsync(match.LobbyId, alice, bob);

        Assert.True(await CloseIfAbandonedAsync(match.LobbyId));
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        var lobby = await db.Lobbies.Include(l => l.Members).SingleAsync(l => l.Id == match.LobbyId, Cancellation);
        Assert.Equal(LobbyStatus.Finished, lobby.Status);
        Assert.Empty(lobby.Members);
        Assert.False(await db.Matches.AnyAsync(m => m.LobbyId == match.LobbyId, Cancellation));
        Assert.False(await db.PlayerGuesses.AnyAsync(g => g.PlayerId == alice.Id, Cancellation));
        Assert.Equal(0, await MatchesPlayedAsync(alice));
        Assert.Equal(HttpStatusCode.NotFound, (await alice.GetCurrentAsync()).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await alice.GetSummaryAsync(match.MatchId)).StatusCode);
    }

    [Fact]
    public async Task OnePlayerLeaves_LobbyStaysOpenForTheOther()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);

        await bob.LeaveAsync();

        Assert.False(await CloseIfAbandonedAsync(match.LobbyId));
        Assert.Equal(HttpStatusCode.OK, (await alice.GuessAsync(match.MatchId, roundNumber: 1)).StatusCode);
    }

    [Fact]
    public async Task EveryoneLeavesTheRematch_TheFinishedMatchBeforeItStillCounts()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var first = await alice.HostMatchAsync(rounds: 1, bob);
        var joinCode = (await (await alice.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Lobby.JoinCode;
        (await alice.GuessAsync(first.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(first.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        await alice.WaitForAsync<MatchSummaryDto>("MatchFinished");
        (await alice.ReopenAsync(joinCode)).EnsureSuccessStatusCode();
        (await bob.SetReadyAsync(joinCode)).EnsureSuccessStatusCode();
        (await alice.StartAsync(joinCode)).EnsureSuccessStatusCode();

        await EveryoneLeavesAsync(first.LobbyId, alice, bob);

        Assert.True(await CloseIfAbandonedAsync(first.LobbyId));
        Assert.Equal(1, await MatchesPlayedAsync(alice));
        Assert.Equal(HttpStatusCode.OK, (await alice.GetSummaryAsync(first.MatchId)).StatusCode);
    }

    // One after the other, in the order given. The server notices a closed connection a moment later, and if it saw
    // Bob go while Alice was still there with her guess in, the last round and the match would rightly finish.
    private async Task EveryoneLeavesAsync(int lobbyId, params TestPlayer[] players)
    {
        var presence = factory.Services.GetRequiredService<ILobbyPresence>();
        foreach (var player in players)
        {
            await player.LeaveAsync();
            var deadline = DateTime.UtcNow.AddSeconds(10);
            while (presence.OnlinePlayers(lobbyId).Contains(player.Id) && DateTime.UtcNow < deadline)
                await Task.Delay(20, Cancellation);
            Assert.DoesNotContain(player.Id, presence.OnlinePlayers(lobbyId));
        }
    }

    // What LobbyDepartures does once the grace period is over; when that is, is tested in LobbyDeparturesTests.
    private async Task<bool> CloseIfAbandonedAsync(int lobbyId)
    {
        using var scope = factory.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<ILobbyService>().CloseIfAbandonedAsync(lobbyId, Cancellation);
    }

    private static async Task<int> MatchesPlayedAsync(TestPlayer player) =>
        (await player.Http.GetFromJsonAsync<PlayerStatsDto>($"/api/players/{player.Id}/stats", Cancellation))!.MatchesPlayed;

    public async ValueTask DisposeAsync()
    {
        foreach (var player in _players)
            await player.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
