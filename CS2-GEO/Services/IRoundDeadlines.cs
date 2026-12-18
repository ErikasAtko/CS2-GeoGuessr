namespace CS2_GEO.Services;

/// <summary>Ends multiplayer rounds whose time has run out, whether or not everyone has guessed.</summary>
public interface IRoundDeadlines
{
    /// <summary>
    /// Called whenever a round's <see cref="Data.Entities.MatchRound.Deadline"/> is set or moved. Returns right
    /// away; the round is closed once the deadline and <see cref="MatchOptions.LateGuessGrace"/> have passed,
    /// unless everyone has guessed before that.
    /// </summary>
    void RoundEndsAt(int matchId, int roundNumber, DateTime deadline);
}
