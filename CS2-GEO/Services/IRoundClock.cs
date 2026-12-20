using CS2_GEO.Data.Entities;

namespace CS2_GEO.Services;

/// <summary>
/// How long a multiplayer round runs: when its clock starts, how the first guess shortens it, and when it is over.
/// The services that start, play and close rounds ask this instead of reading <see cref="MatchOptions"/>
/// themselves, so a different timing rule is a change here, not in each of them.
/// </summary>
public interface IRoundClock
{
    /// <summary>The full length of a round, which the players' timer is measured against.</summary>
    TimeSpan RoundDuration { get; }

    /// <summary>When the first round of a match that starts at <paramref name="now"/> runs out.</summary>
    DateTime FirstRoundEndsAt(DateTime now);

    /// <summary>
    /// Starts the round after one that closed at <paramref name="closedAt"/>. Its clock runs from when the
    /// players have seen the results and moved on to it.
    /// </summary>
    void StartAfterResults(MatchRound round, DateTime closedAt);

    /// <summary>
    /// Moves the deadline in for a guess at <paramref name="now"/>, so everyone else has a short while left.
    /// Only the first guess of a round moves it, since the deadline only ever comes earlier. <c>true</c> if it moved.
    /// </summary>
    bool ShortenForGuess(MatchRound round, DateTime now);

    /// <summary>
    /// When a round with this deadline stops taking guesses: a little after it, so a guess that left the browser
    /// right as time ran out still counts.
    /// </summary>
    DateTime ClosesAt(DateTime deadline);

    /// <summary>Whether the round's time is up at <paramref name="now"/>. A round without a deadline never is.</summary>
    bool IsOver(MatchRound round, DateTime now);
}
