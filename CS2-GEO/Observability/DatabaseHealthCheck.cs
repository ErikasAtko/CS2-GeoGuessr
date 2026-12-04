using CS2_GEO.Data;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace CS2_GEO.Observability;

/// <summary>Reports healthy only if the database the app actually uses is reachable right now.</summary>
public class DatabaseHealthCheck(GameDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            return await db.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("Cannot connect to the database.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Cannot connect to the database.", ex);
        }
    }
}
