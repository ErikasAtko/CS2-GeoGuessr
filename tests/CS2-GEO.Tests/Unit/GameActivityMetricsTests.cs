using CS2_GEO.Observability;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Diagnostics.Metrics.Testing;

namespace CS2_GEO.Tests.Unit;

public sealed class GameActivityMetricsTests : IDisposable
{
    private static readonly string _meterName = TestMeterFactory.NameOf(GameMetrics.MeterName);

    private readonly TestMeterFactory _meterFactory = new();

    [Fact]
    public void GameStarted_AddsOneForItsMode()
    {
        using var started = new MetricCollector<long>(_meterFactory, _meterName, GameActivityMetrics.GamesStartedName);
        var metrics = new GameActivityMetrics(_meterFactory);

        metrics.GameStarted(GameMode.Multiplayer);

        var measurements = started.GetMeasurementSnapshot();
        Assert.Equal(1, measurements.ContainsTags(new KeyValuePair<string, object?>("mode", "multiplayer")).EvaluateAsCounter());
        Assert.Equal(0, measurements.ContainsTags(new KeyValuePair<string, object?>("mode", "singleplayer")).EvaluateAsCounter());
    }

    // Prometheus can't see a counter grow that first appears as 1, so both modes have to be there from the start.
    [Fact]
    public void New_StartsBothModesAtZero()
    {
        using var started = new MetricCollector<long>(_meterFactory, _meterName, GameActivityMetrics.GamesStartedName);

        _ = new GameActivityMetrics(_meterFactory);

        var measurements = started.GetMeasurementSnapshot();
        Assert.All(measurements, m => Assert.Equal(0, m.Value));
        Assert.Equal(["multiplayer", "singleplayer"], measurements.Select(m => (string)m.Tags["mode"]!).Order());
    }

    [Fact]
    public void GuessScored_RecordsTheScoreForItsMode()
    {
        using var scores = new MetricCollector<int>(_meterFactory, _meterName, GameActivityMetrics.GuessScoreName);
        var metrics = new GameActivityMetrics(_meterFactory);

        metrics.GuessScored(GameMode.Singleplayer, 4200);

        var recorded = Assert.Single(scores.GetMeasurementSnapshot());
        Assert.Equal(4200, recorded.Value);
        Assert.Equal("singleplayer", recorded.Tags["mode"]);
    }

    public void Dispose() => _meterFactory.Dispose();
}
