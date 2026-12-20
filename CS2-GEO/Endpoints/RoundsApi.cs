using CS2_GEO.Dtos;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

public static class RoundsApi
{
    public static void MapRoundsApi(this WebApplication app)
    {
        app.MapGet("/api/rounds/random", async (string? map, IRoundsService service, CancellationToken cancellationToken) =>
        {
            var round = await service.GetRandomRoundAsync(map, cancellationToken);
            return round is null ? Results.NotFound("Round not found") : Results.Ok(round);
        });

        app.MapPost("/api/rounds/{locationId:int}/guess", async (int locationId, GuessRequestDto guess, IRoundsService service, CancellationToken cancellationToken) =>
        {
            if (guess.HasHalfAPoint())
                return Results.BadRequest("Send both x and y for a guess, or neither when the round ran out of time");

            var result = await service.SubmitGuessAsync(locationId, guess, cancellationToken);
            return result.Error switch
            {
                RoundGuessError.LocationNotFound => Results.NotFound("Round not found"),
                RoundGuessError.NoSuchFloor => Results.BadRequest("This map's radar has no such floor"),
                _ => Results.Ok(result.Result),
            };
        });
    }
}
