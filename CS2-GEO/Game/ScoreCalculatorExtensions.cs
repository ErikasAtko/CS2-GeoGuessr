namespace CS2_GEO.Game;

public static class ScoreCalculatorExtensions
{
    /// <summary>Scores a guess. A round that ran out of time without one (<c>null</c>) is a miss.</summary>
    public static GuessResult CalculateOrMiss(this IScoreCalculator calculator, Point? guess, Point actual) =>
        guess is { } point ? calculator.Calculate(point, actual) : GuessResult.NoGuess(actual);
}
