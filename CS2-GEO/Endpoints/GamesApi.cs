using CS2_GEO.Dtos;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

public static class GamesApi
{
    public static void MapGamesApi(this WebApplication app)
    {
        var group = app.MapGroup("/api/games");

        // Every handler takes a CancellationToken: minimal APIs bind it to HttpContext.RequestAborted, so
        // database work stops when the client disconnects instead of running for nobody.

        // GET /api/games/new?maps=de_dust2,de_mirage&rounds=5 - distinct random locations, each round on a random picked map
        group.MapGet("/new", async (string? maps, IGamesService service, CancellationToken cancellationToken, int rounds = 5) =>
        {
            var mapCodes = maps?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [];
            var result = await service.CreateNewGameAsync(mapCodes, rounds, cancellationToken);
            return result.Error switch
            {
                NewGameError.TooFewRounds => Results.BadRequest("A game needs at least one round"),
                NewGameError.NoLocationsFound => Results.NotFound("No locations found"),
                NewGameError.UnplayableMaps => Results.NotFound($"These maps can't be played: {string.Join(", ", result.UnplayableMaps!)}"),
                _ => Results.Ok(result.Game),
            };
        });

        // POST /api/games/summary - re-scores every guess and returns the rounds best to worst
        group.MapPost("/summary", async (GameSummaryRequestDto request, IGamesService service, CancellationToken cancellationToken) =>
        {
            var result = await service.BuildSummaryAsync(request, cancellationToken);
            return result.Error switch
            {
                SummaryError.NoGuesses => Results.BadRequest("No guesses submitted"),
                SummaryError.DuplicateGuess => Results.BadRequest("Each location can only be guessed once per game"),
                SummaryError.IncompleteGuess => Results.BadRequest("Send both x and y for a guess, or neither when the round ran out of time"),
                SummaryError.NoSuchFloor => Results.BadRequest("A guess is on a floor its map's radar doesn't have"),
                SummaryError.LocationNotFound => Results.NotFound($"Location {result.MissingLocationId} not found"),
                _ => Results.Ok(result.Summary),
            };
        });
    }
}
