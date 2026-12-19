using CS2_GEO.Game;

namespace CS2_GEO.Tests.Unit.Fakes;

/// <summary>The scoring Program.cs registers: the exponential curve with the wrong-floor penalty around it.</summary>
public static class RealScoring
{
    public static IScoreCalculator Calculator(ScoringOptions? options = null)
    {
        options ??= new ScoringOptions();
        var tiers = new ThresholdScoreTierClassifier(options);
        return new WrongFloorScoreCalculator(new ExponentialScoreCalculator(options, tiers), options, tiers);
    }
}
