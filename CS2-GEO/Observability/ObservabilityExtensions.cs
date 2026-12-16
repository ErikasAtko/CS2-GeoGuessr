using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;

namespace CS2_GEO.Observability;

/// <summary>Health checks and metrics, so Program.cs only wires the app together.</summary>
public static class ObservabilityExtensions
{
    private const string ReadyTag = "ready";

    public static IServiceCollection AddObservability(this IServiceCollection services)
    {
        services.AddSingleton<GameMetrics>();
        services.AddSingleton<IGameActivityMetrics, GameActivityMetrics>();
        services.AddSingleton<ReadinessMonitor>();
        services.AddSingleton<IHealthCheckPublisher>(provider => provider.GetRequiredService<ReadinessMonitor>());
        services.AddSingleton<IReadiness>(provider => provider.GetRequiredService<ReadinessMonitor>());

        // The timeout: an unreachable server (Tailscale off) doesn't refuse the connection, it just never answers.
        services.AddHealthChecks()
            .AddCheck<DatabaseHealthCheck>("database", tags: [ReadyTag], timeout: TimeSpan.FromSeconds(3));
        services.Configure<HealthCheckPublisherOptions>(options =>
        {
            options.Delay = TimeSpan.FromSeconds(1);
            options.Period = TimeSpan.FromSeconds(5);
        });

        services.AddOpenTelemetry().ConfigureResource(resource => resource.AddService("cs2geo-api")).WithMetrics(metrics => metrics
            .AddMeter(GameMetrics.MeterName)
            .AddAspNetCoreInstrumentation()
            // GameMetrics' gauges read the database fresh on every call; the exporter's default
            // response caching would otherwise serve a stale scrape to anyone polling faster than that.
            .AddPrometheusExporter(options => options.ScrapeResponseCacheDurationMilliseconds = 0));

        return services;
    }

    public static void MapObservability(this WebApplication app)
    {
        // Instruments only exist once something constructs the class that creates them, and nothing in the app
        // asks for GameMetrics. The MeterProvider goes first, because it has to be listening before
        // GameActivityMetrics records its starting zeros.
        app.Services.GetRequiredService<MeterProvider>();
        app.Services.GetRequiredService<GameMetrics>();
        app.Services.GetRequiredService<IGameActivityMetrics>();

        // Live: the process answers. It checks nothing else, because a platform restarts an app that isn't live,
        // and a restart doesn't fix the database. Ready: it can serve players, so it checks the database.
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).DisableHttpMetrics();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = check => check.Tags.Contains(ReadyTag) }).DisableHttpMetrics();

        // Left out of the HTTP metrics, like the health checks: otherwise Prometheus would count its own scrapes
        // as traffic.
        app.MapPrometheusScrapingEndpoint("/metrics").DisableHttpMetrics();
    }
}
