using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using CS2_GEO.Dtos;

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

    [Theory]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task Health_DatabaseReachable_ReturnsHealthy(string url)
    {
        var response = await factory.CreateClient().GetAsync(url, Cancellation);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync(Cancellation));
    }

    // With the database down the app can't serve players, but restarting it wouldn't help: ready fails, live
    // doesn't. The metric behind the alert follows, down and up again.
    [Fact]
    public async Task DatabaseDown_IsLiveButNotReadyUntilItIsBack()
    {
        var client = factory.CreateClient();
        await WaitForGaugeAsync("cs2geo_ready", 1);
        try
        {
            factory.DatabaseLooksDown = true;

            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/health/live", Cancellation)).StatusCode);
            Assert.Equal(HttpStatusCode.ServiceUnavailable, (await client.GetAsync("/health/ready", Cancellation)).StatusCode);
            await WaitForGaugeAsync("cs2geo_ready", 0);
            // Asking a dead database would hold up the scrape, so these say nothing rather than something wrong.
            Assert.DoesNotContain("cs2geo_lobbies_active{", await MetricsAsync());
        }
        finally
        {
            factory.DatabaseLooksDown = false;
        }

        await WaitForGaugeAsync("cs2geo_ready", 1);
        Assert.Contains("cs2geo_lobbies_active{", await MetricsAsync());
    }

    [Fact]
    public async Task GamesStarted_CountsEachModeByItself()
    {
        const string started = "cs2geo_games_started_total";
        await using var host = await TestPlayer.CreateAsync(factory, nameof(GamesStarted_CountsEachModeByItself));
        await using var guest = await TestPlayer.CreateAsync(factory);
        var singleplayer = await MetricAsync(started, "singleplayer");
        var multiplayer = await MetricAsync(started, "multiplayer");

        (await host.Http.GetAsync("/api/games/new?rounds=3", Cancellation)).EnsureSuccessStatusCode();
        Assert.Equal(singleplayer + 1, await MetricAsync(started, "singleplayer"));
        Assert.Equal(multiplayer, await MetricAsync(started, "multiplayer"));

        await host.HostMatchAsync(rounds: 1, guest);
        Assert.Equal(singleplayer + 1, await MetricAsync(started, "singleplayer"));
        Assert.Equal(multiplayer + 1, await MetricAsync(started, "multiplayer"));
    }

    [Fact]
    public async Task GuessScore_RecordsThePointsOfAMultiplayerGuess()
    {
        const string points = "cs2geo_guess_score_sum";
        await using var host = await TestPlayer.CreateAsync(factory, nameof(GuessScore_RecordsThePointsOfAMultiplayerGuess));
        await using var guest = await TestPlayer.CreateAsync(factory);
        var match = await host.HostMatchAsync(rounds: 2, guest);
        // Two guesses, because the histogram only exists after the first one ever.
        (await host.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await guest.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        var before = await MetricAsync(points, "multiplayer");

        var response = await host.GuessAsync(match.MatchId, roundNumber: 2);

        var ack = (await response.Content.ReadFromJsonAsync<SubmitGuessAckDto>(Cancellation))!;
        Assert.Equal(before + ack.Score, await MetricAsync(points, "multiplayer"));
    }

    // Prometheus and the health checks call these every few seconds; counted, they would look like players.
    [Fact]
    public async Task Metrics_LeaveOutTheMonitoringsOwnRequests()
    {
        var client = factory.CreateClient();
        await client.GetAsync("/health/ready", Cancellation);
        await client.GetAsync("/api/maps", Cancellation);
        await client.GetAsync("/metrics", Cancellation);

        var requests = (await client.GetStringAsync(new Uri("/metrics", UriKind.Relative), Cancellation))
            .Split('\n')
            .Where(l => l.StartsWith("http_server_request_duration_seconds_count", StringComparison.Ordinal))
            .ToList();

        Assert.Contains(requests, l => l.Contains("/api/maps"));
        Assert.DoesNotContain(requests, l => l.Contains("health") || l.Contains("metrics") || l.Contains("hubs"));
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
        await using var guest = await TestPlayer.CreateAsync(factory);
        var before = await GaugeAsync("cs2geo_matches_active");

        await host.HostMatchAsync(rounds: 3, guest);
        Assert.Equal(before + 1, await GaugeAsync("cs2geo_matches_active"));

        await host.LeaveAsync();
        await guest.LeaveAsync();
        await WaitForGaugeAsync("cs2geo_matches_active", before);
    }

    private Task<string> MetricsAsync() =>
        factory.CreateClient().GetStringAsync(new Uri("/metrics", UriKind.Relative), Cancellation);

    private Task<double> GaugeAsync(string name) => MetricAsync(name, mode: null);

    /// <summary>The value of the one line with that name, and with that <c>mode</c> label if it has one.</summary>
    private async Task<double> MetricAsync(string name, string? mode)
    {
        var line = (await MetricsAsync())
            .Split('\n')
            .Single(l => l.StartsWith($"{name}{{", StringComparison.Ordinal) && (mode is null || l.Contains($"mode=\"{mode}\"")));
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
