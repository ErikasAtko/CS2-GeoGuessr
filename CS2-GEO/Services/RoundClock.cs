using CS2_GEO.Data.Entities;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

public class RoundClock(IOptions<MatchOptions> options) : IRoundClock
{
    private MatchOptions Options => options.Value;

    public TimeSpan RoundDuration => Options.RoundDuration;

    public DateTime FirstRoundEndsAt(DateTime now) => now + Options.RoundDuration;

    public void StartAfterResults(MatchRound round, DateTime closedAt) =>
        round.Deadline = closedAt + Options.ResultsShownFor + Options.RoundDuration;

    public bool ShortenForGuess(MatchRound round, DateTime now)
    {
        var shortened = now + Options.TimeAfterFirstGuess;
        if (round.Deadline is not { } deadline || shortened >= deadline)
            return false;

        round.Deadline = shortened;
        return true;
    }

    public DateTime ClosesAt(DateTime deadline) => deadline + Options.LateGuessGrace;

    public bool IsOver(MatchRound round, DateTime now) =>
        round.Deadline is { } deadline && now >= ClosesAt(deadline);
}
