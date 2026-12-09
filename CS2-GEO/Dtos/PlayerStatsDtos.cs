namespace CS2_GEO.Dtos;

/// <summary>
/// A player's record across finished multiplayer matches. Singleplayer games aren't stored, so they never count.
/// Averages are 0 when there is nothing to average yet.
/// </summary>
/// <param name="IsRegistered">
/// <c>false</c> for a guest, whose nickname anyone can type: their stats may mix several people.
/// </param>
/// <param name="MatchesWon">Matches finished in first place (ties share it) against at least one opponent.</param>
/// <param name="WinRate">
/// <paramref name="MatchesWon"/> out of the matches that had an opponent, from 0 to 1: a match played alone can't be won.
/// </param>
/// <param name="RoundsPlayed">Rounds the player guessed in; a round missed while disconnected isn't counted.</param>
/// <param name="PerfectRounds">Guesses that got the maximum score.</param>
/// <param name="AverageDistanceUnits">Mean distance from the real location, in the maps' own (Hammer) units.</param>
/// <param name="Maps">Every map the player has guessed on, best first (highest average round score).</param>
/// <param name="RecentMatches">The latest finished matches, newest first.</param>
public record PlayerStatsDto(
    int PlayerId,
    string Nickname,
    bool IsRegistered,
    int MatchesPlayed,
    int MatchesWon,
    double WinRate,
    int TotalScore,
    double AverageMatchScore,
    int BestMatchScore,
    int RoundsPlayed,
    double AverageRoundScore,
    int BestRoundScore,
    int PerfectRounds,
    double AverageDistanceUnits,
    List<MapStatsDto> Maps,
    List<RecentMatchDto> RecentMatches);

public record MapStatsDto(string MapCode, string MapName, int RoundsPlayed, double AverageScore, int BestScore, double AverageDistanceUnits);

/// <param name="Placement">1 for the winner; players with the same score share a place.</param>
public record RecentMatchDto(int MatchId, DateTime FinishedAt, int Score, int Placement, int PlayerCount);
