using System.Security.Claims;
using CS2_GEO.Auth;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

public static class MatchesApi
{
    public static void MapMatchesApi(this WebApplication app)
    {
        // Every match action is done as a player, guest or registered: no session token, 401.
        var group = app.MapGroup("/api/matches").RequireAuthorization();

        // POST /api/matches/start - the lobby host starts the match: picks the shared rounds and broadcasts round 1 to everyone
        group.MapPost("/start", async (StartMatchRequestDto request, ClaimsPrincipal user, IMatchService matchService, CancellationToken cancellationToken) =>
        {
            var result = await matchService.StartAsync(request.JoinCode, user.GetPlayerId(), cancellationToken);
            return result.Error switch
            {
                StartMatchError.LobbyNotFound => Results.NotFound("Lobby not found"),
                StartMatchError.NotHost => EndpointResults.Forbidden("Only the host can start the match"),
                StartMatchError.AlreadyStarted => Results.BadRequest("Match already started"),
                StartMatchError.NotEnoughPlayers => Results.BadRequest("A match needs at least 2 players"),
                StartMatchError.NotEveryoneReady => Results.BadRequest("Not everyone is ready yet"),
                StartMatchError.NoLocationsFound => Results.NotFound("No locations found for this map"),
                _ => Results.Ok(result.Match),
            };
        });

        // POST /api/matches/{matchId}/guess - scores the caller's guess for whichever round is still open; once everyone in
        // the match has guessed, the result (and the next round, or final standings) goes out over the hub, not in this response
        group.MapPost("/{matchId:int}/guess", async (int matchId, SubmitGuessRequestDto request, ClaimsPrincipal user, IMatchRoundService matchRounds, CancellationToken cancellationToken) =>
        {
            var result = await matchRounds.SubmitGuessAsync(matchId, user.GetPlayerId(), request.RoundNumber, new Point(request.X, request.Y, request.Floor), cancellationToken);
            return result.Error switch
            {
                SubmitGuessError.MatchNotFound => Results.NotFound("Match not found"),
                SubmitGuessError.NotAParticipant => EndpointResults.Forbidden("You are not playing in this match"),
                SubmitGuessError.MatchFinished => Results.BadRequest("Match already finished"),
                SubmitGuessError.AlreadyGuessed => Results.BadRequest("Already guessed this round"),
                _ => Results.Ok(result.Ack),
            };
        });

        // GET /api/matches/{matchId}/summary - the final standings, for a player who was disconnected when they went out over the hub
        group.MapGet("/{matchId:int}/summary", async (int matchId, ClaimsPrincipal user, IMatchService matchService, CancellationToken cancellationToken) =>
        {
            var result = await matchService.GetSummaryAsync(matchId, user.GetPlayerId(), cancellationToken);
            return result.Error switch
            {
                MatchSummaryError.MatchNotFound => Results.NotFound("Match not found"),
                MatchSummaryError.NotAParticipant => EndpointResults.Forbidden("You are not playing in this match"),
                MatchSummaryError.NotFinished => Results.Conflict("The match is still running"),
                _ => Results.Ok(result.Summary),
            };
        });
    }
}
