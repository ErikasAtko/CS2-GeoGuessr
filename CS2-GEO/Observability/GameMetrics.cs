using System.Diagnostics.Metrics;
using CS2_GEO.Data;
using CS2_GEO.Data.Entities;
using CS2_GEO.Hubs;

namespace CS2_GEO.Observability;

/// <summary>
/// The app's own metrics (besides the HTTP ones OpenTelemetry's ASP.NET Core instrumentation already
/// emits): how many lobbies and matches are live right now, worked out fresh on every metrics scrape.
/// <para>
/// "Live" means someone is connected to it. The database alone can't answer that: a lobby only becomes
/// <see cref="LobbyStatus.Finished"/> when its match finishes, so a lobby everyone closed the tab on, or a
/// match abandoned halfway, would stay "active" forever and the gauges would only ever go up. So the
/// lobbies come from <see cref="ConnectionRegistry"/> (who is connected to which lobby), and the database
/// says which of those are still unfinished. Nothing is counted up and down by hand, so a restart or a
/// player resuming into an existing match can't make the numbers drift: after a restart every client
/// reconnects and rejoins its lobby, and the gauges follow.
/// </para>
/// </summary>
public class GameMetrics
{
    public const string MeterName = "CS2Geo";

    public GameMetrics(IMeterFactory meterFactory, IServiceScopeFactory scopeFactory, ConnectionRegistry connections, ReadinessMonitor readiness)
    {
        var meter = meterFactory.Create(MeterName);
        meter.CreateObservableGauge(
            "cs2geo.lobbies.active",
            () => Count(scopeFactory, connections, readiness, (db, lobbyIds) =>
                db.Lobbies.Count(l => lobbyIds.Contains(l.Id) && l.Status != LobbyStatus.Finished)),
            description: "Unfinished lobbies with at least one player connected.");
        meter.CreateObservableGauge(
            "cs2geo.matches.active",
            () => Count(scopeFactory, connections, readiness, (db, lobbyIds) =>
                db.Matches.Count(m => lobbyIds.Contains(m.LobbyId) && m.Status == MatchStatus.InProgress)),
            description: "Matches in progress with at least one player connected.");
    }

    // The observable-instrument callback is synchronous (it's invoked from the metrics collection
    // pipeline, not from request code), so it uses EF's synchronous Count instead of blocking on
    // CountAsync. It runs once per scrape, outside any request. While the database is known to be down
    // there is no value to report, and waiting for it would hold up every other metric in the scrape.
    private static IEnumerable<Measurement<int>> Count(
        IServiceScopeFactory scopeFactory,
        ConnectionRegistry connections,
        ReadinessMonitor readiness,
        Func<GameDbContext, List<int>, int> query)
    {
        if (readiness.IsKnownUnready)
            return [];

        var lobbyIds = connections.ConnectedLobbies().ToList();
        if (lobbyIds.Count == 0)
            return [new Measurement<int>(0)];

        using var scope = scopeFactory.CreateScope();
        return [new Measurement<int>(query(scope.ServiceProvider.GetRequiredService<GameDbContext>(), lobbyIds))];
    }
}
