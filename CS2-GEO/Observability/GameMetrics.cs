using System.Diagnostics.Metrics;

namespace CS2_GEO.Observability;

/// <summary>
/// The app's own metrics (besides the HTTP ones OpenTelemetry's ASP.NET Core instrumentation already
/// emits): how many lobbies and matches are currently live. Registered as a singleton and updated right
/// where lobbies/matches start and finish, instead of polling the database on every metrics scrape.
/// </summary>
public class GameMetrics
{
    public const string MeterName = "CS2Geo";

    private readonly UpDownCounter<int> _activeLobbies;
    private readonly UpDownCounter<int> _activeMatches;

    public GameMetrics(IMeterFactory meterFactory)
    {
        var meter = meterFactory.Create(MeterName);
        _activeLobbies = meter.CreateUpDownCounter<int>(
            "cs2geo.lobbies.active",
            description: "Lobbies that have been created but have not finished.");
        _activeMatches = meter.CreateUpDownCounter<int>(
            "cs2geo.matches.active",
            description: "Matches currently in progress.");
    }

    public void LobbyCreated() => _activeLobbies.Add(1);
    public void LobbyFinished() => _activeLobbies.Add(-1);
    public void MatchStarted() => _activeMatches.Add(1);
    public void MatchFinished() => _activeMatches.Add(-1);
}
