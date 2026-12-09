using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;

namespace CS2_GEO.Services;

public class PlayerStatsService(
    IPlayerRepository players,
    IPlayerStatsRepository stats,
    IPlayerStatsCalculator calculator,
    ScoringOptions scoring) : IPlayerStatsService
{
    public async Task<PlayerStatsDto?> GetAsync(int playerId, CancellationToken cancellationToken)
    {
        var player = await players.FindByIdAsync(playerId, cancellationToken);
        if (player is null)
            return null;

        var matches = await stats.GetFinishedMatchResultsAsync(playerId, cancellationToken);
        var maps = await stats.GetMapGuessTotalsAsync(playerId, scoring.MaxScore, cancellationToken);
        return calculator.Calculate(player, matches, maps);
    }
}
