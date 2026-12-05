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

    // Exercises the gauge actually reading the database (not a stale or stuck value), not just that
    // the endpoint exists: a regression that broke the query would otherwise still pass the test
    // above. Checks "at least +1", not "exactly +1": the whole suite shares one database (see
    // Cs2GeoApiFactory) and runs classes in parallel, so another test's own lobby can land in the
    // same window - this counts every active lobby, by design, not just this test's own.
    [Fact]
    public async Task Metrics_AfterCreatingALobby_ActiveLobbiesCounterIncreases()
    {
        await using var player = await TestPlayer.CreateAsync(factory, nameof(Metrics_AfterCreatingALobby_ActiveLobbiesCounterIncreases));
        var before = await ActiveLobbiesAsync();

        await player.CreateLobbyAsync(rounds: 1);

        var after = await ActiveLobbiesAsync();
        Assert.True(after >= before + 1, $"Expected at least {before + 1} active lobbies, but found {after}.");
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
