using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Services;

namespace CS2_GEO.Tests.Unit;

// The statistics rules on their own: what counts as a win, how averages are weighted, how maps are
// ranked. The inputs are the sums the database would return, so no database is needed.
public class PlayerStatsCalculatorTests
{
    private static readonly DateTime _start = new(2026, 12, 1, 12, 0, 0, DateTimeKind.Utc);

    private readonly PlayerStatsCalculator _calculator = new();
    private readonly Player _player = new() { Id = 7, Nickname = "Ieva" };

    private static PlayerMatchResult Match(int id, int score, int placement = 1, int playerCount = 2) =>
        new(id, _start.AddHours(id), score, placement, playerCount);

    private static PlayerMapGuessTotals Map(string code, int rounds, long totalScore, int bestScore = 5000, double totalDistance = 0, int perfectRounds = 0) =>
        new(code, code.ToUpperInvariant(), rounds, totalScore, bestScore, totalDistance, perfectRounds);

    [Fact]
    public void Calculate_NoMatchesYet_EverythingIsZeroAndEmpty()
    {
        var stats = _calculator.Calculate(_player, [], []);

        Assert.Equal(7, stats.PlayerId);
        Assert.Equal("Ieva", stats.Nickname);
        Assert.Equal(0, stats.MatchesPlayed);
        Assert.Equal(0, stats.WinRate);
        Assert.Equal(0, stats.AverageMatchScore);
        Assert.Equal(0, stats.BestMatchScore);
        Assert.Equal(0, stats.AverageRoundScore);
        Assert.Equal(0, stats.BestRoundScore);
        Assert.Equal(0, stats.AverageDistanceUnits);
        Assert.Empty(stats.Maps);
        Assert.Empty(stats.RecentMatches);
    }

    [Fact]
    public void Calculate_Guest_IsNotRegistered()
    {
        Assert.False(_calculator.Calculate(_player, [], []).IsRegistered);
    }

    [Fact]
    public void Calculate_PlayerWithAccount_IsRegistered()
    {
        _player.Account = new Account();

        Assert.True(_calculator.Calculate(_player, [], []).IsRegistered);
    }

    [Fact]
    public void Calculate_MatchTotals_SumAverageAndBest()
    {
        var stats = _calculator.Calculate(_player, [Match(1, 6000), Match(2, 9000), Match(3, 3000)], []);

        Assert.Equal(3, stats.MatchesPlayed);
        Assert.Equal(18000, stats.TotalScore);
        Assert.Equal(6000, stats.AverageMatchScore);
        Assert.Equal(9000, stats.BestMatchScore);
    }

    // A first place shared with a tied player is still a win.
    [Fact]
    public void Calculate_FirstPlaces_CountAsWins()
    {
        var stats = _calculator.Calculate(_player, [Match(1, 9000, placement: 1), Match(2, 5000, placement: 2), Match(3, 7000, placement: 1)], []);

        Assert.Equal(2, stats.MatchesWon);
        Assert.Equal(2.0 / 3, stats.WinRate, precision: 10);
    }

    // Alone in a lobby, first place is automatic: it counts as played but neither as a win nor a loss.
    [Fact]
    public void Calculate_MatchWithoutOpponents_IsLeftOutOfTheWinRate()
    {
        var stats = _calculator.Calculate(_player, [Match(1, 9000, placement: 1, playerCount: 1), Match(2, 5000, placement: 2)], []);

        Assert.Equal(2, stats.MatchesPlayed);
        Assert.Equal(0, stats.MatchesWon);
        Assert.Equal(0, stats.WinRate);
    }

    [Fact]
    public void Calculate_RoundTotals_AreWeightedAcrossMaps()
    {
        var stats = _calculator.Calculate(_player, [], [
            Map("de_mirage", rounds: 3, totalScore: 9000, bestScore: 5000, totalDistance: 600, perfectRounds: 1),
            Map("de_inferno", rounds: 1, totalScore: 1000, bestScore: 1000, totalDistance: 1400),
        ]);

        Assert.Equal(4, stats.RoundsPlayed);
        Assert.Equal(2500, stats.AverageRoundScore);
        Assert.Equal(5000, stats.BestRoundScore);
        Assert.Equal(1, stats.PerfectRounds);
        Assert.Equal(500, stats.AverageDistanceUnits);
    }

    [Fact]
    public void Calculate_Maps_BestAverageFirst()
    {
        var stats = _calculator.Calculate(_player, [], [
            Map("de_dust2", rounds: 2, totalScore: 4000),
            Map("de_mirage", rounds: 2, totalScore: 8000, totalDistance: 100),
            Map("de_inferno", rounds: 4, totalScore: 12000),
        ]);

        Assert.Equal(["de_mirage", "de_inferno", "de_dust2"], stats.Maps.Select(m => m.MapCode));
        var mirage = stats.Maps[0];
        Assert.Equal("DE_MIRAGE", mirage.MapName);
        Assert.Equal(2, mirage.RoundsPlayed);
        Assert.Equal(4000, mirage.AverageScore);
        Assert.Equal(50, mirage.AverageDistanceUnits);
    }

    // An average over more rounds says more about the player, so it wins a tie.
    [Fact]
    public void Calculate_MapsWithEqualAverages_MoreRoundsFirst()
    {
        var stats = _calculator.Calculate(_player, [], [Map("de_dust2", rounds: 1, totalScore: 3000), Map("de_mirage", rounds: 5, totalScore: 15000)]);

        Assert.Equal(["de_mirage", "de_dust2"], stats.Maps.Select(m => m.MapCode));
    }

    [Fact]
    public void Calculate_RecentMatches_NewestFirstAndCapped()
    {
        var matches = Enumerable.Range(1, PlayerStatsCalculator.RecentMatchCount + 5).Select(id => Match(id, id * 100)).ToList();

        var stats = _calculator.Calculate(_player, matches, []);

        Assert.Equal(PlayerStatsCalculator.RecentMatchCount, stats.RecentMatches.Count);
        Assert.Equal(matches.Count, stats.RecentMatches[0].MatchId);
        Assert.Equal(matches.Select(m => m.MatchId).Reverse().Take(PlayerStatsCalculator.RecentMatchCount), stats.RecentMatches.Select(m => m.MatchId));
        // Every match still counts toward the totals, not just the recent ones.
        Assert.Equal(matches.Count, stats.MatchesPlayed);
    }
}
