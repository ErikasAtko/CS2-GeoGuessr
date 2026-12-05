using System.Diagnostics.Metrics;
using CS2_GEO.Data;
using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Observability;

/// <summary>
/// The app's own metrics (besides the HTTP ones OpenTelemetry's ASP.NET Core instrumentation already
/// emits): how many lobbies and matches are currently live, read straight from the database on every
/// metrics scrape. Not updated from an in-memory counter: a counter touched only where
/// lobbies/matches start and finish would lose track of anything already in progress before the app
/// last restarted, or of a player resuming into an existing match instead of starting a fresh one
/// (see "resume session on reload") - the database is the only place that's always accurate.
/// </summary>
public class GameMetrics
{
    public const string MeterName = "CS2Geo";

    public GameMetrics(IMeterFactory meterFactory, IServiceScopeFactory scopeFactory)
    {
        var meter = meterFactory.Create(MeterName);
        meter.CreateObservableGauge(
            "cs2geo.lobbies.active",
            () => Count(scopeFactory, db => db.Lobbies.CountAsync(l => l.Status != LobbyStatus.Finished)),
            description: "Lobbies that have been created but have not finished.");
        meter.CreateObservableGauge(
            "cs2geo.matches.active",
            () => Count(scopeFactory, db => db.Matches.CountAsync(m => m.Status == MatchStatus.InProgress)),
            description: "Matches currently in progress.");
    }

    // The observable-instrument callback is synchronous (it's invoked from the metrics collection
    // pipeline, not from request code), so a dedicated scope's DbContext is queried and blocked on
    // here rather than threaded through as async.
    private static int Count(IServiceScopeFactory scopeFactory, Func<GameDbContext, Task<int>> query)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        return query(db).GetAwaiter().GetResult();
    }
}
