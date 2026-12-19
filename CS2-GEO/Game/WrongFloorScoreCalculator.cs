namespace CS2_GEO.Game;

/// <summary>
/// Wraps another calculator and cuts the score of a guess placed on the wrong floor by
/// <see cref="ScoringOptions.WrongFloorMultiplier"/>. The distance stays the flat one on the minimap.
/// </summary>
public class WrongFloorScoreCalculator(IScoreCalculator inner, ScoringOptions options, IScoreTierClassifier tierClassifier) : IScoreCalculator
{
    public int MaxScore => inner.MaxScore;

    public GuessResult Calculate(Point guess, Point actual)
    {
        var result = inner.Calculate(guess, actual);
        if (guess.Floor == actual.Floor)
            return result;

        var score = (int)Math.Round(result.Score * options.WrongFloorMultiplier);
        return result with { Score = score, Tier = tierClassifier.Classify(score) };
    }
}
