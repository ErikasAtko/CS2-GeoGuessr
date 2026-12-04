using System.Net;

namespace CS2_GEO.Tests.Integration;

public class ObservabilityApiTests(Cs2GeoApiFactory factory)
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Health_DatabaseReachable_ReturnsHealthy()
    {
        var response = await factory.CreateClient().GetAsync("/health", Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync(Cancellation));
    }

    [Fact]
    public async Task Metrics_ReturnsPrometheusFormatWithGameMetrics()
    {
        var response = await factory.CreateClient().GetAsync("/metrics", Cancellation);
        var body = await response.Content.ReadAsStringAsync(Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("cs2geo_lobbies_active", body);
        Assert.Contains("cs2geo_matches_active", body);
    }

    // Exercises the actual counter wiring (LobbyService -> GameMetrics -> the exporter), not just
    // that the endpoints exist: a regression that stopped incrementing the counter would otherwise
    // still pass the test above.
    [Fact]
    public async Task Metrics_AfterCreatingALobby_ActiveLobbiesCounterIncreases()
    {
        await using var player = await TestPlayer.CreateAsync(factory, nameof(Metrics_AfterCreatingALobby_ActiveLobbiesCounterIncreases));
        var before = await ActiveLobbiesAsync();

        await player.CreateLobbyAsync(rounds: 1);

        var after = await ActiveLobbiesAsync();
        Assert.Equal(before + 1, after);
    }

    private async Task<double> ActiveLobbiesAsync()
    {
        var body = await factory.CreateClient().GetStringAsync(new Uri("/metrics", UriKind.Relative), Cancellation);
        var line = body
            .Split('\n')
            .Single(l => l.StartsWith("cs2geo_lobbies_active", StringComparison.Ordinal) && !l.StartsWith('#'));
        return double.Parse(line.Split(' ')[^1]);
    }
}
