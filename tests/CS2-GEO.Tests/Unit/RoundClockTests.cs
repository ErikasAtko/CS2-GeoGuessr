using CS2_GEO.Data.Entities;
using CS2_GEO.Services;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Tests.Unit;

// The timing rules on their own. MatchRoundServiceTests covers how a match plays out with them.
public class RoundClockTests
{
    private static readonly DateTime _now = new(2026, 1, 1, 12, 0, 0, DateTimeKind.Utc);

    private readonly RoundClock _clock = new(Options.Create(new MatchOptions
    {
        RoundDuration = TimeSpan.FromSeconds(60),
        TimeAfterFirstGuess = TimeSpan.FromSeconds(15),
        ResultsShownFor = TimeSpan.FromSeconds(5),
        LateGuessGrace = TimeSpan.FromSeconds(2),
    }));

    [Fact]
    public void FirstRoundEndsAt_TheFullRoundFromNow()
    {
        Assert.Equal(_now.AddSeconds(60), _clock.FirstRoundEndsAt(_now));
    }

    [Fact]
    public void StartAfterResults_CountsTheTimeTheResultsAreShownFirst()
    {
        var round = new MatchRound();

        _clock.StartAfterResults(round, _now);

        Assert.Equal(_now.AddSeconds(65), round.Deadline);
    }

    [Fact]
    public void ShortenForGuess_FirstGuess_LeavesTheOthers15Seconds()
    {
        var round = new MatchRound { Deadline = _now.AddSeconds(50) };

        Assert.True(_clock.ShortenForGuess(round, _now));
        Assert.Equal(_now.AddSeconds(15), round.Deadline);
    }

    // After the first guess the deadline is already that close, so a later guess would push it back.
    [Fact]
    public void ShortenForGuess_DeadlineAlreadyCloser_LeavesItAlone()
    {
        var round = new MatchRound { Deadline = _now.AddSeconds(10) };

        Assert.False(_clock.ShortenForGuess(round, _now));
        Assert.Equal(_now.AddSeconds(10), round.Deadline);
    }

    [Fact]
    public void ShortenForGuess_RoundWithoutDeadline_StaysWithout()
    {
        var round = new MatchRound();

        Assert.False(_clock.ShortenForGuess(round, _now));
        Assert.Null(round.Deadline);
    }

    [Fact]
    public void IsOver_OnlyOnceTheGraceAfterTheDeadlineHasPassed()
    {
        var round = new MatchRound { Deadline = _now };

        Assert.False(_clock.IsOver(round, _now.AddSeconds(1.9)));
        Assert.True(_clock.IsOver(round, _now.AddSeconds(2)));
        Assert.Equal(_now.AddSeconds(2), _clock.ClosesAt(_now));
    }

    [Fact]
    public void IsOver_RoundWithoutDeadline_NeverIs()
    {
        Assert.False(_clock.IsOver(new MatchRound(), DateTime.MaxValue));
    }
}
