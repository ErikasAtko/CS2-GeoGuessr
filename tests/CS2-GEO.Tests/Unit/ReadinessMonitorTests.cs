using CS2_GEO.Observability;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.Metrics.Testing;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Testing;

namespace CS2_GEO.Tests.Unit;

public sealed class ReadinessMonitorTests : IDisposable
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly TestMeterFactory _meterFactory = new();
    private readonly FakeLogger<ReadinessMonitor> _logger = new();
    private readonly MetricCollector<int> _ready;
    private readonly ReadinessMonitor _monitor;

    public ReadinessMonitorTests()
    {
        _ready = new MetricCollector<int>(_meterFactory, TestMeterFactory.NameOf(GameMetrics.MeterName), ReadinessMonitor.ReadyName);
        _monitor = new ReadinessMonitor(_meterFactory, _logger);
    }

    // Saying 0 before the first check would fire the alert at every start, and saying 1 would be a guess.
    [Fact]
    public void BeforeTheFirstCheck_ReportsNothing()
    {
        _ready.RecordObservableInstruments();

        Assert.Empty(_ready.GetMeasurementSnapshot());
        Assert.False(_monitor.IsKnownUnready);
    }

    [Theory]
    [InlineData(HealthStatus.Healthy, 1)]
    [InlineData(HealthStatus.Degraded, 0)]
    [InlineData(HealthStatus.Unhealthy, 0)]
    public async Task Publish_IsOneOnlyWhenHealthy(HealthStatus status, int expected)
    {
        await _monitor.PublishAsync(Report(status), Cancellation);

        _ready.RecordObservableInstruments();
        Assert.Equal(expected, _ready.LastMeasurement!.Value);
        Assert.Equal(expected == 0, _monitor.IsKnownUnready);
    }

    // The check runs every few seconds: an hour of outage must not be hundreds of identical errors.
    [Fact]
    public async Task Publish_LogsOnceWhenItGoesDownAndOnceWhenItComesBack()
    {
        foreach (var status in new[] { HealthStatus.Healthy, HealthStatus.Unhealthy, HealthStatus.Unhealthy, HealthStatus.Healthy, HealthStatus.Healthy })
            await _monitor.PublishAsync(Report(status), Cancellation);

        Assert.Equal([LogLevel.Error, LogLevel.Information], _logger.Collector.GetSnapshot().Select(r => r.Level));
        Assert.Contains("database", _logger.Collector.GetSnapshot()[0].Message);
    }

    private static HealthReport Report(HealthStatus status) => new(
        new Dictionary<string, HealthReportEntry>
        {
            ["database"] = new(status, "Cannot connect to the database.", TimeSpan.Zero, exception: null, data: null),
        },
        TimeSpan.Zero);

    public void Dispose()
    {
        _ready.Dispose();
        _meterFactory.Dispose();
    }
}
