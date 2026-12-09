using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data.Repositories;

// Reads only, so nothing is tracked. An abandoned match stays InProgress forever and is never counted.
public class PlayerStatsRepository(GameDbContext db) : IPlayerStatsRepository
{
    public Task<List<PlayerMatchResult>> GetFinishedMatchResultsAsync(int playerId, CancellationToken cancellationToken) =>
        db.MatchParticipants
            .AsNoTracking()
            .Where(p => p.PlayerId == playerId && p.Match.Status == MatchStatus.Finished)
            .OrderByDescending(p => p.Match.FinishedAt)
            .ThenByDescending(p => p.MatchId)
            .Select(p => new PlayerMatchResult(
                p.MatchId,
                p.Match.FinishedAt!.Value,
                p.TotalScore,
                p.Match.Participants.Count(other => other.TotalScore > p.TotalScore) + 1,
                p.Match.Participants.Count))
            .ToListAsync(cancellationToken);

    public Task<List<PlayerMapGuessTotals>> GetMapGuessTotalsAsync(int playerId, int perfectScore, CancellationToken cancellationToken) =>
        db.PlayerGuesses
            .AsNoTracking()
            .Where(g => g.PlayerId == playerId && g.MatchRound.Match.Status == MatchStatus.Finished)
            .GroupBy(g => new { g.MatchRound.Location.Map.Code, g.MatchRound.Location.Map.DisplayName })
            .Select(map => new PlayerMapGuessTotals(
                map.Key.Code,
                map.Key.DisplayName,
                map.Count(),
                map.Sum(g => (long)g.Score),
                map.Max(g => g.Score),
                map.Sum(g => g.Distance),
                map.Count(g => g.Score >= perfectScore)))
            .ToListAsync(cancellationToken);
}
