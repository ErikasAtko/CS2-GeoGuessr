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
    ILogger<LobbyDepartures> logger) : BackgroundService
{
    private readonly DateTime _startedAt = DateTime.UtcNow;

    /// <summary>Called when a player's last connection to a lobby has dropped.</summary>
    public void PlayerDisconnected(int lobbyId)
    {
        var disconnectedAt = DateTime.UtcNow;
        _ = AfterAsync(options.Value.ReconnectGrace, lifetime.ApplicationStopping, (services, cancellationToken) =>
            services.GetRequiredService<ILobbyService>().RemoveDisconnectedAsync(lobbyId, disconnectedAt, cancellationToken));
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        AfterAsync(options.Value.RestartGrace, stoppingToken, async (services, cancellationToken) =>
        {
            var lobbyService = services.GetRequiredService<ILobbyService>();
            foreach (var lobbyId in await services.GetRequiredService<ILobbyRepository>().GetWaitingIdsAsync(_startedAt, cancellationToken))
                await lobbyService.RemoveDisconnectedAsync(lobbyId, _startedAt, cancellationToken);
        });

    // Logs a failure instead of throwing it: nobody awaits these, and an exception escaping ExecuteAsync would
    // stop the whole app.
    private async Task AfterAsync(TimeSpan delay, CancellationToken stopping, Func<IServiceProvider, CancellationToken, Task> work)
    {
        try
        {
            await Task.Delay(delay, stopping);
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
