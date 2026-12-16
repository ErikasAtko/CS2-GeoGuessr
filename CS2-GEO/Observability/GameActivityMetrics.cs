using System.Diagnostics.Metrics;

namespace CS2_GEO.Observability;

/// <summary>
/// <c>cs2geo.games.started</c> is a counter (it only goes up; the dashboard turns it into games per hour) and
/// <c>cs2geo.guess.score</c> a histogram (how the scores are spread, not just their average). Both are split by
/// mode, which has two values. Never add a player or a lobby as a tag: every distinct value is a separate time series.
/// </summary>
public class GameActivityMetrics : IGameActivityMetrics
{
    public const string GamesStartedName = "cs2geo.games.started";
    public const string GuessScoreName = "cs2geo.guess.score";

    private readonly Counter<long> _gamesStarted;
    private readonly Histogram<int> _guessScore;

    public GameActivityMetrics(IMeterFactory meterFactory)
    {
        var meter = meterFactory.Create(GameMetrics.MeterName);
        _gamesStarted = meter.CreateCounter<long>(GamesStartedName, description: "Games started, by mode.");
        _guessScore = meter.CreateHistogram(
            GuessScoreName,
            description: "Points given for a single guess, by mode.",
            // Scores go from 0 to 5000; the default buckets are meant for milliseconds.
            advice: new InstrumentAdvice<int> { HistogramBucketBoundaries = [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000] });

        // Start both modes at 0. Prometheus can't see a counter grow that first appears as 1, so the first game
        // after every restart would be missing from the dashboard.
        foreach (var mode in Enum.GetValues<GameMode>())
            _gamesStarted.Add(0, Tag(mode));
    }

    public void GameStarted(GameMode mode) => _gamesStarted.Add(1, Tag(mode));

    public void GuessScored(GameMode mode, int score) => _guessScore.Record(score, Tag(mode));

    private static KeyValuePair<string, object?> Tag(GameMode mode) =>
        new("mode", mode == GameMode.Singleplayer ? "singleplayer" : "multiplayer");
}
