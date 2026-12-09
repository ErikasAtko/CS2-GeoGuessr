namespace CS2_GEO.Data.Repositories;

/// <summary>How one player did in one finished match.</summary>
/// <param name="Placement">1 + the number of players who scored more, so tied players share a place.</param>
public record PlayerMatchResult(int MatchId, DateTime FinishedAt, int Score, int Placement, int PlayerCount);

/// <summary>One player's guesses on one map, already summed by the database.</summary>
public record PlayerMapGuessTotals(
    string MapCode,
    string MapName,
    int Rounds,
    long TotalScore,
    int BestScore,
    double TotalDistance,
    int PerfectRounds);

/// <summary>
/// The raw numbers behind a player's statistics, read from finished matches only. Summing happens in the
/// database, so a player's whole history is never loaded; turning sums into averages and rankings is
/// <see cref="Services.IPlayerStatsCalculator"/>'s job.
/// </summary>
public interface IPlayerStatsRepository
{
    /// <summary>One row per finished match the player took part in, newest first.</summary>
    Task<List<PlayerMatchResult>> GetFinishedMatchResultsAsync(int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// The player's guesses in finished matches, grouped by the map of each round's location (a lobby can mix maps).
    /// A guess scoring at least <paramref name="perfectScore"/> counts as perfect.
    /// </summary>
    Task<List<PlayerMapGuessTotals>> GetMapGuessTotalsAsync(int playerId, int perfectScore, CancellationToken cancellationToken);
}
