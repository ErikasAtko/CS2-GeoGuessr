using System.Security.Claims;
using CS2_GEO.Auth;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

public static class PlayersApi
{
    public static void MapPlayersApi(this WebApplication app)
    {
        var group = app.MapGroup("/api/players");

        // GET /api/players/42/stats - anyone's statistics: the game is competitive, so records are public.
        // Nothing private is in them (no email).
        group.MapGet("/{playerId:int}/stats", async (int playerId, IPlayerStatsService stats, CancellationToken cancellationToken) =>
        {
            var result = await stats.GetAsync(playerId, cancellationToken);
            return result is null ? Results.NotFound() : Results.Ok(result);
        });

        // GET /api/players/me/stats - the signed-in player's own statistics, guest or account
        group.MapGet("/me/stats", async (ClaimsPrincipal user, IPlayerStatsService stats, CancellationToken cancellationToken) =>
        {
            var result = await stats.GetAsync(user.GetPlayerId(), cancellationToken);
            return result is null ? Results.NotFound() : Results.Ok(result);
        }).RequireAuthorization();
    }
}
