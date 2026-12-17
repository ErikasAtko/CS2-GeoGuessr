using CS2_GEO.Data.Entities;

namespace CS2_GEO.Tests.Unit;

public class MatchTests
{
    private static MatchRound Round(params (int PlayerId, int Score)[] guesses) =>
        new() { Guesses = guesses.Select(g => new PlayerGuess { PlayerId = g.PlayerId, Score = g.Score }).ToList() };

    [Fact]
    public void RoundsWonBy_CountsEveryRoundWithTheTopScore_TiesIncluded()
    {
        var match = new Match
        {
            Rounds =
            [
                Round((1, 4000), (2, 3000)),
                Round((1, 2500), (2, 2500)),
                Round((1, 100), (2, 4900)),
            ],
        };

        Assert.Equal(2, match.RoundsWonBy(1));
        Assert.Equal(2, match.RoundsWonBy(2));
        Assert.Equal(0, match.RoundsWonBy(3));
    }

    [Fact]
    public void RoundsWonBy_RoundNobodyScoredIn_CountsForNoOne()
    {
        var match = new Match { Rounds = [Round((1, 0), (2, 0)), Round()] };

        Assert.Equal(0, match.RoundsWonBy(1));
        Assert.Equal(0, match.RoundsWonBy(2));
    }
}
