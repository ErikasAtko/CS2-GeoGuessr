using System.Collections.Concurrent;
using CS2_GEO.Data.Repositories;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

/// <summary>
/// Makes closing the tab count as leaving a lobby that hasn't started, a few seconds later (see
/// <see cref="LobbyOptions"/>). At startup it does the same for the lobbies left from before: nobody is
/// connected to the restarted server yet, so their players get time to reconnect, and whoever doesn't is out.
/// A player who creates or joins a lobby but never connects to it is out the same way.
/// Once the match is running nobody is taken out, but the lobby closes when everyone has been gone for a while.
/// A singleton and hosted service, so the waits outlive the request or hub call that started them.
/// </summary>
public class LobbyDepartures(
    IServiceScopeFactory scopes,
    IOptions<LobbyOptions> options,
    IHostApplicationLifetime lifetime,
    TimeProvider time,
    ILogger<LobbyDepartures> logger) : BackgroundService, ILobbyDepartures
{
    private readonly DateTime _startedAt = time.GetUtcNow().UtcDateTime;

    // The latest join or disconnect of every player whose grace period is running. Each player has their own, so
    // one player's wait running out never removes another who has only just dropped. A newer join or disconnect
    // of the same player replaces the older one, whose wait then does nothing: each one gets the full time.
    private readonly ConcurrentDictionary<(int LobbyId, int PlayerId), object> _waiting = new();

    // The latest join or disconnect in each lobby. Only that one's wait may close the lobby, so it is always the
    // last player to go who gets the full time to come back.
    private readonly ConcurrentDictionary<int, object> _closing = new();

    public void PlayerDisconnected(int lobbyId, int playerId)
    {
        RemoveLaterIfOffline(lobbyId, playerId, options.Value.ReconnectGrace, joinedBefore: time.GetUtcNow().UtcDateTime);
        CloseLaterIfAbandoned(lobbyId);
    }

    public void PlayerJoined(int lobbyId, int playerId)
    {
        // Any membership counts: a newer join would have replaced this wait.
        RemoveLaterIfOffline(lobbyId, playerId, options.Value.FirstConnectGrace, joinedBefore: DateTime.MaxValue);
        CloseLaterIfAbandoned(lobbyId);
    }

    private void CloseLaterIfAbandoned(int lobbyId)
    {
        var wait = new object();
        _closing[lobbyId] = wait;

        _ = AfterAsync(options.Value.AbandonedMatchGrace, lifetime.ApplicationStopping, async (services, cancellationToken) =>
        {
            if (_closing.TryRemove(KeyValuePair.Create(lobbyId, wait)))
                await CloseIfAbandonedAsync(services, lobbyId, cancellationToken);
        });
    }

    private async Task CloseIfAbandonedAsync(IServiceProvider services, int lobbyId, CancellationToken cancellationToken)
    {
        if (await services.GetRequiredService<ILobbyService>().CloseIfAbandonedAsync(lobbyId, cancellationToken))
            logger.LogInformation("Everyone left lobby {LobbyId} during its match: closed it without results", lobbyId);
    }

    private void RemoveLaterIfOffline(int lobbyId, int playerId, TimeSpan grace, DateTime joinedBefore)
    {
        var key = (lobbyId, playerId);
        var wait = new object();
        _waiting[key] = wait;

        _ = AfterAsync(grace, lifetime.ApplicationStopping, async (services, cancellationToken) =>
        {
            if (_waiting.TryRemove(KeyValuePair.Create(key, wait)))
            {
                await services.GetRequiredService<ILobbyService>()
                    .RemoveDisconnectedAsync(lobbyId, joinedBefore, graceIsOver: id => id == playerId, cancellationToken);
            }
        });
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        AfterAsync(options.Value.RestartGrace, stoppingToken, async (services, cancellationToken) =>
        {
            var lobbyService = services.GetRequiredService<ILobbyService>();
            var lobbies = services.GetRequiredService<ILobbyRepository>();
            foreach (var lobbyId in await lobbies.GetWaitingIdsAsync(_startedAt, cancellationToken))
            {
                // Someone who did come back and dropped again a moment ago has their own wait running.
                await lobbyService.RemoveDisconnectedAsync(
                    lobbyId, _startedAt, graceIsOver: id => !_waiting.ContainsKey((lobbyId, id)), cancellationToken);
            }

            foreach (var lobbyId in await lobbies.GetInProgressIdsAsync(_startedAt, cancellationToken))
            {
                if (!_closing.ContainsKey(lobbyId))
                    await CloseIfAbandonedAsync(services, lobbyId, cancellationToken);
            }
        });

    // Logs a failure instead of throwing it: nobody awaits these, and an exception escaping ExecuteAsync would
    // stop the whole app.
    private async Task AfterAsync(TimeSpan delay, CancellationToken stopping, Func<IServiceProvider, CancellationToken, Task> work)
    {
        try
        {
            await Task.Delay(delay, time, stopping);
            using var scope = scopes.CreateScope();
            await work(scope.ServiceProvider, stopping);
        }
        catch (OperationCanceledException) when (stopping.IsCancellationRequested)
        {
            // The app is shutting down; the next start clears these lobbies.
        }
        catch (Exception e)
        {
            logger.LogError(e, "Could not remove disconnected players from a lobby or close it");
        }
    }
}
