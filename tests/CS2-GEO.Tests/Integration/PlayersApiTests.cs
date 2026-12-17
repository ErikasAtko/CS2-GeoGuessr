using System.Net;
using System.Net.Http.Json;
using CS2_GEO.Data;
using CS2_GEO.Data.Entities;
using CS2_GEO.Dtos;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace CS2_GEO.Tests.Integration;

// Player statistics through the real API and PostgreSQL: the sums the database does, and who may see
// which stats. The averaging and ranking rules themselves are in PlayerStatsCalculatorTests.
public class PlayersApiTests(Cs2GeoApiFactory factory) : IAsyncDisposable
{
    private readonly List<TestPlayer> _players = [];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private async Task<TestPlayer> PlayerAsync(string nickname)
    {
        var player = await TestPlayer.CreateAsync(factory, nickname);
        _players.Add(player);
        return player;
    }

    private async Task<PlayerStatsDto> GetStatsAsync(int playerId)
    {
        var response = await factory.CreateClient().GetAsync($"/api/players/{playerId}/stats", Cancellation);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<PlayerStatsDto>(Cancellation))!;
    }

    // Matches written straight to the database, so every number is known in advance (real matches pick
    // random locations). Checks the SQL side: placements, ties, per-map sums, and that a match still in
    // progress doesn't count.
    [Fact]
    public async Task Stats_KnownMatchHistory_AddsUpCorrectly()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        var locations = await db.Locations.Include(l => l.Map).Where(l => l.Map.Code == "de_mirage").OrderBy(l => l.Id).Take(2).ToListAsync(Cancellation);
        var alice = new Player { Nickname = "StatsAlice", CreatedAt = DateTime.UtcNow };
        var bob = new Player { Nickname = "StatsBob", CreatedAt = DateTime.UtcNow };
        var lobby = new Lobby { JoinCode = Guid.NewGuid().ToString("N"), HostPlayer = alice, Status = LobbyStatus.Finished, CreatedAt = DateTime.UtcNow };
        var finishedAt = DateTime.UtcNow.AddHours(-2);

        // First match: Alice loses 7000 to 9000.
        var first = NewMatch(lobby, MatchStatus.Finished, finishedAt);
        var round1 = AddRound(first, 1, locations[0]);
        var round2 = AddRound(first, 2, locations[1]);
        AddParticipant(first, alice, 7000);
        AddParticipant(first, bob, 9000);
        AddGuess(round1, alice, 5000, distance: 0);
        AddGuess(round2, alice, 2000, distance: 300);
        AddGuess(round1, bob, 4500, distance: 10);
        AddGuess(round2, bob, 4500, distance: 10);

        // Second match: a 3000 to 3000 tie, which is a shared first place.
        var second = NewMatch(lobby, MatchStatus.Finished, finishedAt.AddHours(1));
        var round3 = AddRound(second, 1, locations[0]);
        AddParticipant(second, alice, 3000);
        AddParticipant(second, bob, 3000);
        AddGuess(round3, alice, 3000, distance: 100);
        AddGuess(round3, bob, 3000, distance: 100);

        // Third match: still in progress, so it doesn't count yet.
        var third = NewMatch(lobby, MatchStatus.InProgress, finishedAt: null);
        var round4 = AddRound(third, 1, locations[0]);
        AddParticipant(third, alice, 5000);
        AddGuess(round4, alice, 5000, distance: 0);

        db.AddRange(first, second, third);
        await db.SaveChangesAsync(Cancellation);

        var stats = await GetStatsAsync(alice.Id);

        Assert.Equal("StatsAlice", stats.Nickname);
        Assert.False(stats.IsRegistered);
        Assert.Equal(2, stats.MatchesPlayed);
        Assert.Equal(1, stats.MatchesWon);
        Assert.Equal(0.5, stats.WinRate);
        Assert.Equal(10000, stats.TotalScore);
        Assert.Equal(5000, stats.AverageMatchScore);
        Assert.Equal(7000, stats.BestMatchScore);
        Assert.Equal(3, stats.RoundsPlayed);
        Assert.Equal(10000.0 / 3, stats.AverageRoundScore, precision: 6);
        Assert.Equal(5000, stats.BestRoundScore);
        Assert.Equal(1, stats.PerfectRounds);
        Assert.Equal(400.0 / 3, stats.AverageDistanceUnits, precision: 6);

        var map = Assert.Single(stats.Maps);
        Assert.Equal("de_mirage", map.MapCode);
        Assert.Equal(3, map.RoundsPlayed);

        Assert.Equal([second.Id, first.Id], stats.RecentMatches.Select(m => m.MatchId));
        Assert.Equal([1, 2], stats.RecentMatches.Select(m => m.Placement));
        Assert.All(stats.RecentMatches, m => Assert.Equal(2, m.PlayerCount));
    }

    // The same numbers a real match reports in its MatchFinished standings.
    [Fact]
    public async Task Stats_AfterARealMatch_MatchTheFinalStandings()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);

        (await alice.GuessAsync(match.MatchId, roundNumber: 1, x: 0.4, y: 0.4)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(match.MatchId, roundNumber: 1, x: 0.6, y: 0.6)).EnsureSuccessStatusCode();
        var standings = (await alice.WaitForAsync<MatchSummaryDto>("MatchFinished")).Standings;

        var stats = await GetStatsAsync(alice.Id);

        var aliceScore = standings.Single(s => s.PlayerId == alice.Id).TotalScore;
        Assert.Equal(1, stats.MatchesPlayed);
        Assert.Equal(1, stats.RoundsPlayed);
        Assert.Equal(aliceScore, stats.TotalScore);
        Assert.Equal(aliceScore, stats.BestRoundScore);
        var recent = Assert.Single(stats.RecentMatches);
        Assert.Equal(match.MatchId, recent.MatchId);
        Assert.Equal(aliceScore >= standings.Max(s => s.TotalScore) ? 1 : 2, recent.Placement);
    }

    [Fact]
    public async Task Stats_PlayerWithoutMatches_AllZero()
    {
        var newcomer = await PlayerAsync("Newcomer");

        var stats = await GetStatsAsync(newcomer.Id);

        Assert.Equal(0, stats.MatchesPlayed);
        Assert.Equal(0, stats.RoundsPlayed);
        Assert.Empty(stats.Maps);
        Assert.Empty(stats.RecentMatches);
    }

    [Fact]
    public async Task Stats_UnknownPlayer_Returns404()
    {
        var response = await factory.CreateClient().GetAsync($"/api/players/{int.MaxValue}/stats", Cancellation);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task MyStats_WithAToken_ReturnsTheCallersStats()
    {
        var player = await PlayerAsync("Me");

        var response = await player.Http.GetAsync("/api/players/me/stats", Cancellation);

        response.EnsureSuccessStatusCode();
        Assert.Equal(player.Id, (await response.Content.ReadFromJsonAsync<PlayerStatsDto>(Cancellation))!.PlayerId);
    }

    [Fact]
    public async Task MyStats_WithoutAToken_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/players/me/stats", Cancellation);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    private static Match NewMatch(Lobby lobby, MatchStatus status, DateTime? finishedAt) =>
        new() { Lobby = lobby, Status = status, StartedAt = (finishedAt ?? DateTime.UtcNow).AddMinutes(-5), FinishedAt = finishedAt };

    private static MatchRound AddRound(Match match, int number, Location location)
    {
        var round = new MatchRound { RoundNumber = number, Location = location, CompletedAt = match.FinishedAt };
        match.Rounds.Add(round);
        return round;
    }

    private static void AddParticipant(Match match, Player player, int totalScore) =>
        match.Participants.Add(new MatchParticipant { Player = player, TotalScore = totalScore });

    private static void AddGuess(MatchRound round, Player player, int score, double distance) =>
        round.Guesses.Add(new PlayerGuess { Player = player, Score = score, Distance = distance, SubmittedAt = DateTime.UtcNow });

    public async ValueTask DisposeAsync()
    {
        foreach (var player in _players)
            await player.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
