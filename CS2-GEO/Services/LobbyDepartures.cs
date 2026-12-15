using System.Collections.Concurrent;
using CS2_GEO.Data.Repositories;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

/// <summary>
/// Makes closing the tab count as leaving a lobby that hasn't started, a few seconds later (see
/// <see cref="LobbyOptions"/>). At startup it does the same for the lobbies left from before: nobody is
/// connected to the restarted server yet, so their players get time to reconnect, and whoever doesn't is out.
/// A singleton and hosted service, so the waits outlive the hub call that started them.
/// </summary>
public class LobbyDepartures(
    IServiceScopeFactory scopes,
    IOptions<LobbyOptions> options,
    IHostApplicationLifetime lifetime,
    TimeProvider time,
    ILogger<LobbyDepartures> logger) : BackgroundService, ILobbyDepartures
{
    private readonly DateTime _startedAt = time.GetUtcNow().UtcDateTime;

    // The latest disconnect of every player whose grace period is running. Each player has their own, so one
    // player's wait running out never removes another who has only just dropped. A newer disconnect of the same
    // player replaces the older one, whose wait then does nothing: every disconnect gets the full time.
    private readonly ConcurrentDictionary<(int LobbyId, int PlayerId), object> _waiting = new();

    public void PlayerDisconnected(int lobbyId, int playerId)
    {
        var disconnectedAt = time.GetUtcNow().UtcDateTime;
        var key = (lobbyId, playerId);
        var disconnect = new object();
        _waiting[key] = disconnect;

        _ = AfterAsync(options.Value.ReconnectGrace, lifetime.ApplicationStopping, async (services, cancellationToken) =>
        {
            if (_waiting.TryRemove(KeyValuePair.Create(key, disconnect)))
            {
                await services.GetRequiredService<ILobbyService>()
                    .RemoveDisconnectedAsync(lobbyId, disconnectedAt, graceIsOver: id => id == playerId, cancellationToken);
            }
        });
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        AfterAsync(options.Value.RestartGrace, stoppingToken, async (services, cancellationToken) =>
        {
            var lobbyService = services.GetRequiredService<ILobbyService>();
            foreach (var lobbyId in await services.GetRequiredService<ILobbyRepository>().GetWaitingIdsAsync(_startedAt, cancellationToken))
            {
                // Someone who did come back and dropped again a moment ago has their own wait running.
                await lobbyService.RemoveDisconnectedAsync(
                    lobbyId, _startedAt, graceIsOver: id => !_waiting.ContainsKey((lobbyId, id)), cancellationToken);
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
            logger.LogError(e, "Could not remove disconnected players from a lobby");
        }
    }
}
