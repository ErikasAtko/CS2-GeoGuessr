using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

/// <summary>
/// Turns the stored per-match and per-map numbers into the statistics a player sees: averages, win rate,
/// best maps. Kept apart from the queries (Single Responsibility): pure, with no database, so every rule here
/// is unit-tested on its own.
/// </summary>
public interface IPlayerStatsCalculator
{
    PlayerStatsDto Calculate(Player player, IReadOnlyList<PlayerMatchResult> matches, IReadOnlyList<PlayerMapGuessTotals> maps);
}
