using CS2_GEO.Data.Repositories;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

/// <summary>
/// Closes a round when its time is up (see <see cref="MatchOptions"/>). At startup it does the same for the rounds
/// that were running before a restart, using the deadlines stored with them.
/// A singleton and hosted service, so the waits outlive the request that started them.
/// <para>
/// A wait doesn't have to be cancelled when its round closes early or its deadline moves: the deadline only ever
/// moves earlier, and <see cref="IMatchRoundService.CloseExpiredRoundAsync"/> reads the stored one again and does
/// nothing for a round that has closed. A wait that ends before the round is due (a timer firing a little early),
/// or whose close fails, keeps going until the round is closed, so no round can stay open for good.
/// </para>
/// </summary>
public class RoundDeadlines(
    IServiceScopeFactory scopes,
    IOptions<MatchOptions> options,
    IHostApplicationLifetime lifetime,
    TimeProvider time,
    ILogger<RoundDeadlines> logger) : BackgroundService, IRoundDeadlines
{
    public void RoundEndsAt(int matchId, int roundNumber, DateTime deadline) =>
        _ = CloseLaterAsync(matchId, roundNumber, deadline, lifetime.ApplicationStopping);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = scopes.CreateScope();
            var running = await scope.ServiceProvider.GetRequiredService<IMatchRepository>().GetRunningRoundDeadlinesAsync(stoppingToken);
            foreach (var round in running)
                _ = CloseLaterAsync(round.MatchId, round.RoundNumber, round.Deadline, stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Shutting down before startup finished; the next start picks these rounds up.
        }
        catch (Exception e)
        {
            logger.LogError(e, "Could not resume the round deadlines of running matches");
        }
    }

    // Logs a failure and tries again instead of throwing it: nobody awaits these.
    private async Task CloseLaterAsync(int matchId, int roundNumber, DateTime deadline, CancellationToken stopping)
    {
        var due = deadline + options.Value.LateGuessGrace;
        var retryAt = due;
        while (!stopping.IsCancellationRequested)
        {
            try
            {
                var wait = due - time.GetUtcNow().UtcDateTime;
                if (wait > TimeSpan.Zero)
                    await Task.Delay(wait, time, stopping);

                retryAt = time.GetUtcNow().UtcDateTime + options.Value.RoundCloseRetryDelay;
                using var scope = scopes.CreateScope();
                var stillOpenUntil = await scope.ServiceProvider.GetRequiredService<IMatchRoundService>().CloseExpiredRoundAsync(matchId, roundNumber);
                if (stillOpenUntil is null)
                    return;
                due = stillOpenUntil.Value + options.Value.LateGuessGrace;
            }
            catch (OperationCanceledException) when (stopping.IsCancellationRequested)
            {
                // The app is shutting down; the next start picks this round up again.
                return;
            }
            catch (Exception e)
            {
                logger.LogError(e, "Could not close round {RoundNumber} of match {MatchId} after its time ran out, trying again", roundNumber, matchId);
                due = retryAt;
            }
        }
    }
}
