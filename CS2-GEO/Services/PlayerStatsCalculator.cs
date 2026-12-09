using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public class PlayerStatsCalculator : IPlayerStatsCalculator
{
    public const int RecentMatchCount = 10;

    public PlayerStatsDto Calculate(Player player, IReadOnlyList<PlayerMatchResult> matches, IReadOnlyList<PlayerMapGuessTotals> maps)
    {
        // Alone in a lobby you always finish first; that isn't a win, so the win rate only counts
        // matches that had an opponent.
        var contested = matches.Where(m => m.PlayerCount > 1).ToList();
        var won = contested.Count(m => m.Placement == 1);

        var rounds = maps.Sum(m => m.Rounds);

        return new PlayerStatsDto(
            player.Id,
            player.Nickname,
            IsRegistered: player.Account is not null,
            MatchesPlayed: matches.Count,
            MatchesWon: won,
            WinRate: Ratio(won, contested.Count),
            TotalScore: matches.Sum(m => m.Score),
            AverageMatchScore: matches.Count == 0 ? 0 : matches.Average(m => m.Score),
            BestMatchScore: matches.Count == 0 ? 0 : matches.Max(m => m.Score),
            RoundsPlayed: rounds,
            AverageRoundScore: Ratio(maps.Sum(m => m.TotalScore), rounds),
            BestRoundScore: maps.Count == 0 ? 0 : maps.Max(m => m.BestScore),
            PerfectRounds: maps.Sum(m => m.PerfectRounds),
            AverageDistanceUnits: Ratio(maps.Sum(m => m.TotalDistance), rounds),
            Maps: maps
                .Select(m => new MapStatsDto(m.MapCode, m.MapName, m.Rounds, Ratio(m.TotalScore, m.Rounds), m.BestScore, Ratio(m.TotalDistance, m.Rounds)))
                // Best first; with equal averages, the map with more rounds behind its average ranks higher.
                .OrderByDescending(m => m.AverageScore)
                .ThenByDescending(m => m.RoundsPlayed)
                .ThenBy(m => m.MapName, StringComparer.Ordinal)
                .ToList(),
            RecentMatches: matches
                .OrderByDescending(m => m.FinishedAt)
                .ThenByDescending(m => m.MatchId)
                .Take(RecentMatchCount)
                .Select(m => new RecentMatchDto(m.MatchId, m.FinishedAt, m.Score, m.Placement, m.PlayerCount))
                .ToList());
    }

    private static double Ratio(double part, double whole) => whole == 0 ? 0 : part / whole;
}
