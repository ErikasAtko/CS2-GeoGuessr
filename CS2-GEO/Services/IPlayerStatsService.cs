using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public interface IPlayerStatsService
{
    /// <summary>The player's statistics, or <c>null</c> if there is no player with that id.</summary>
    Task<PlayerStatsDto?> GetAsync(int playerId, CancellationToken cancellationToken);
}
