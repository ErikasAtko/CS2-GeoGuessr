namespace CS2_GEO.Game;

public record GuessResult(Point ActualLocation, double Distance, int Score, ScoreTier Tier, bool HasGuess = true)
{
    public static GuessResult NoGuess(Point actual) => new(actual, double.PositiveInfinity, 0, ScoreTier.Miss, HasGuess: false);
}
