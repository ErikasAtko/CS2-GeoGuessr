namespace CS2_GEO.Services;

/// <summary>Bound from the "Matches" configuration section: how long a multiplayer round may run.</summary>
public class MatchOptions
{
    public const string SectionName = "Matches";

    /// <summary>The longest a round can run, even if nobody guesses.</summary>
    public TimeSpan RoundDuration { get; set; } = TimeSpan.FromSeconds(60);

    /// <summary>Once the first player has guessed, how long everyone else still has.</summary>
    public TimeSpan TimeAfterFirstGuess { get; set; } = TimeSpan.FromSeconds(15);

    /// <summary>
    /// How long a round's results are shown before the next round starts, so its clock only starts once the
    /// players can see it. The frontend moves on after the same time (AUTO_ADVANCE_SECONDS in useAutoAdvance.ts).
    /// </summary>
    public TimeSpan ResultsShownFor { get; set; } = TimeSpan.FromSeconds(5);

    /// <summary>
    /// How long after the deadline a guess is still taken. When time runs out, the browser sends the pin the
    /// player placed but didn't submit, and that request needs a moment to arrive.
    /// </summary>
    public TimeSpan LateGuessGrace { get; set; } = TimeSpan.FromSeconds(2);

    /// <summary>How long to wait before trying again when closing a round whose time is up failed.</summary>
    public TimeSpan RoundCloseRetryDelay { get; set; } = TimeSpan.FromSeconds(2);
}
