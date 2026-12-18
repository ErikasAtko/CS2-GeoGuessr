using System.Security.Claims;
using CS2_GEO.Auth;
using CS2_GEO.Dtos;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

public static class LobbiesApi
{
    public static void MapLobbiesApi(this WebApplication app)
    {
        // Every lobby action is done as a player, guest or registered: no session token, 401.
        var group = app.MapGroup("/api/lobbies").RequireAuthorization();

        // POST /api/lobbies - creates a lobby hosted by the caller, returning a join code to share with friends
        group.MapPost("/", async (CreateLobbyRequestDto request, ClaimsPrincipal user, ILobbyService lobbyService, CancellationToken cancellationToken) =>
        {
            var result = await lobbyService.CreateAsync(user.GetPlayerId(), request.MapCode, request.RoundCount, cancellationToken);
            return result.Error switch
            {
                CreateLobbyError.TooFewRounds => Results.BadRequest("A lobby needs at least one round"),
                _ => Results.Ok(result.Lobby),
            };
        });

        // POST /api/lobbies/{joinCode}/join - adds the caller to a waiting lobby, or 409s if it just filled up
        group.MapPost("/{joinCode}/join", async (string joinCode, ClaimsPrincipal user, ILobbyService lobbyService, CancellationToken cancellationToken) =>
        {
            var result = await lobbyService.JoinAsync(joinCode, user.GetPlayerId(), cancellationToken);
            return result.Error switch
            {
                JoinLobbyError.NotFound => Results.NotFound("Lobby not found"),
                JoinLobbyError.AlreadyStarted => Results.BadRequest("Lobby already started"),
                _ => Results.Ok(result.Lobby),
            };
        });

        // POST /api/lobbies/{joinCode}/leave - takes the caller out of a waiting or finished lobby; the next player becomes host if
        // the host left, and a lobby nobody is left in closes
        group.MapPost("/{joinCode}/leave", async (string joinCode, ClaimsPrincipal user, ILobbyService lobbyService, CancellationToken cancellationToken) =>
        {
            var error = await lobbyService.LeaveAsync(joinCode, user.GetPlayerId(), cancellationToken);
            return error switch
            {
                LeaveLobbyError.NotFound => Results.NotFound("Lobby not found"),
                LeaveLobbyError.AlreadyStarted => Results.BadRequest("The match has already started"),
                _ => Results.NoContent(),
            };
        });

        group.MapPost("/{joinCode}/ready", async (string joinCode, SetReadyRequestDto request, ClaimsPrincipal user, ILobbyService lobbyService, CancellationToken cancellationToken) =>
        {
            var result = await lobbyService.SetReadyAsync(joinCode, user.GetPlayerId(), request.Ready, cancellationToken);
            return result.Error switch
            {
                SetReadyError.NotFound => Results.NotFound("Lobby not found"),
                SetReadyError.NotAMember => EndpointResults.Forbidden("You are not in this lobby"),
                SetReadyError.AlreadyStarted => Results.BadRequest("The match has already started"),
                _ => Results.Ok(result.Lobby),
            };
        });

        // POST /api/lobbies/{joinCode}/reopen - the host opens the lobby again after its match, for a rematch
        group.MapPost("/{joinCode}/reopen", async (string joinCode, ClaimsPrincipal user, ILobbyService lobbyService, CancellationToken cancellationToken) =>
        {
            var result = await lobbyService.ReopenAsync(joinCode, user.GetPlayerId(), cancellationToken);
            return result.Error switch
            {
                ReopenLobbyError.NotFound => Results.NotFound("Lobby not found"),
                ReopenLobbyError.NotHost => EndpointResults.Forbidden("Only the host can start a rematch"),
                ReopenLobbyError.AlreadyStarted => Results.BadRequest("The match has already started"),
                _ => Results.Ok(result.Lobby),
            };
        });

        group.MapPut("/{joinCode}/maps", async (string joinCode, ChangeLobbyMapsRequestDto request, ClaimsPrincipal user, ILobbyMapsService lobbyMaps, CancellationToken cancellationToken) =>
        {
            var result = await lobbyMaps.ChangeMapsAsync(joinCode, user.GetPlayerId(), request.MapCodes ?? [], cancellationToken);
            return result.Error switch
            {
                ChangeMapsError.NotFound => Results.NotFound("Lobby not found"),
                ChangeMapsError.NotHost => EndpointResults.Forbidden("Only the host can change the maps"),
                ChangeMapsError.AlreadyStarted => Results.BadRequest("The match has already started"),
                ChangeMapsError.NoMaps => Results.BadRequest("Pick at least one map"),
                ChangeMapsError.UnplayableMaps => Results.BadRequest($"These maps can't be played: {string.Join(", ", result.UnplayableMaps!)}"),
                _ => Results.Ok(result.Lobby),
            };
        });

        // GET /api/lobbies/current - resumes the caller into their active lobby (and its current match
        // round, if one's running), since a reloaded page only has the session token, not that state.
        group.MapGet("/current", async (ClaimsPrincipal user, ILobbyService lobbyService, IMatchService matchService, CancellationToken cancellationToken) =>
        {
            var lobby = await lobbyService.GetCurrentAsync(user.GetPlayerId(), cancellationToken);
            if (lobby is null)
                return Results.NotFound();

            var match = await matchService.GetCurrentStateAsync(lobby.Id, cancellationToken);
            return Results.Ok(new CurrentSessionDto(lobby, match));
        });
    }
}
