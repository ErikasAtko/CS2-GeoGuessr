using System.Globalization;
using System.Net;

namespace CS2_GEO.Tests.Integration;

/// <summary>
/// The gauges count every live lobby and match in the app, not just this test's own. Other test classes
/// run in parallel and connect and disconnect players all the time, which would move the numbers in the
/// middle of these tests. This collection turns parallelisation off: xUnit runs it on its own, after the
/// parallel classes, so nothing else changes the gauges while it runs and the tests can expect exact numbers.
/// </summary>
[CollectionDefinition(DisableParallelization = true)]
public class GaugeCollection;

[Collection(typeof(GaugeCollection))]
public class ObservabilityApiTests(Cs2GeoApiFactory factory)
{
    private static readonly TimeSpan _disconnectTimeout = TimeSpan.FromSeconds(10);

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

    // The bug this guards against: a lobby only became "finished" when its match finished, so a lobby
    // everyone had closed the tab on stayed "active" forever.
    [Fact]
    public async Task ActiveLobbies_CountALobbyOnlyWhileSomeoneIsConnected()
    {
        await using var player = await TestPlayer.CreateAsync(factory, nameof(ActiveLobbies_CountALobbyOnlyWhileSomeoneIsConnected));
        var before = await GaugeAsync("cs2geo_lobbies_active");

        var lobby = await player.CreateLobbyAsync(rounds: 1);
        Assert.Equal(before, await GaugeAsync("cs2geo_lobbies_active"));

        await player.ConnectAsync(lobby.Id);
        Assert.Equal(before + 1, await GaugeAsync("cs2geo_lobbies_active"));

        await player.LeaveAsync();
        await WaitForGaugeAsync("cs2geo_lobbies_active", before);
    }

    [Fact]
    public async Task ActiveMatches_StopCountingAMatchEveryoneLeft()
    {
        await using var host = await TestPlayer.CreateAsync(factory, nameof(ActiveMatches_StopCountingAMatchEveryoneLeft));
        var before = await GaugeAsync("cs2geo_matches_active");

        await host.HostMatchAsync(rounds: 3);
        Assert.Equal(before + 1, await GaugeAsync("cs2geo_matches_active"));

        await host.LeaveAsync();
        await WaitForGaugeAsync("cs2geo_matches_active", before);
    }

    private async Task<double> GaugeAsync(string name)
    {
        var body = await factory.CreateClient().GetStringAsync(new Uri("/metrics", UriKind.Relative), Cancellation);
        var line = body
            .Split('\n')
            .Single(l => l.StartsWith(name, StringComparison.Ordinal) && !l.StartsWith('#'));
        return double.Parse(line.Split(' ')[^1], CultureInfo.InvariantCulture);
    }

    // The server notices a closed connection a moment after the client closes it, so a player who
    // just left stops counting shortly after, not instantly.
    private async Task WaitForGaugeAsync(string name, double expected)
    {
        var deadline = DateTime.UtcNow + _disconnectTimeout;
        double current;
        while ((current = await GaugeAsync(name)) != expected && DateTime.UtcNow < deadline)
            await Task.Delay(50, Cancellation);

        Assert.Equal(expected, current);
    }
}
