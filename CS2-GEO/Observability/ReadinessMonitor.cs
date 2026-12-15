using System.Diagnostics.Metrics;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace CS2_GEO.Observability;

/// <summary>
/// The readiness check as a metric, <c>cs2geo.ready</c>: 1 while the app can serve players, 0 while it can't,
/// so Prometheus can draw it and alert on it. ASP.NET Core runs the checks in the background and publishes the
/// result here. Checking during the scrape instead would make the scrape wait for a dead database, time out,
/// and lose every other metric exactly when they are needed.
/// </summary>
public class ReadinessMonitor : IHealthCheckPublisher
{
    public const string ReadyName = "cs2geo.ready";

    private readonly ILogger<ReadinessMonitor> _logger;

    // Written by the background check, read by the scrape. Null until the first check has finished.
    private volatile HealthReport? _latest;

    public ReadinessMonitor(IMeterFactory meterFactory, ILogger<ReadinessMonitor> logger)
    {
        _logger = logger;
        meterFactory.Create(GameMetrics.MeterName).CreateObservableGauge(
            ReadyName,
            () => _latest is { } report ? [new Measurement<int>(IsReady(report) ? 1 : 0)] : Array.Empty<Measurement<int>>(),
            description: "1 while the readiness check passes (the database answers), otherwise 0.");
    }

    /// <summary>Whether the latest check failed. <c>false</c> before the first one: nothing is known to be wrong yet.</summary>
    public bool IsKnownUnready => _latest is { } report && !IsReady(report);

    public Task PublishAsync(HealthReport report, CancellationToken cancellationToken)
    {
        var wasUnready = IsKnownUnready;
        _latest = report;

        // Only when it changes, not on every check of a long outage.
        if (IsKnownUnready && !wasUnready)
        {
            var (name, failed) = report.Entries.First(e => e.Value.Status != HealthStatus.Healthy);
            _logger.LogError(failed.Exception, "Not ready any more: the {CheckName} check failed. {Reason}", name, failed.Description);
        }
        else if (wasUnready && !IsKnownUnready)
        {
            _logger.LogInformation("Ready again");
        }

        return Task.CompletedTask;
    }

    private static bool IsReady(HealthReport report) => report.Status == HealthStatus.Healthy;
}
