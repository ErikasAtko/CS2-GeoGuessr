using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Observability;

namespace CS2_GEO.Services;

public class RoundsService(ILocationRepository locations, IScoreCalculator calculator, IGameActivityMetrics metrics) : IRoundsService
{
    public async Task<RoundDto?> GetRandomRoundAsync(string? map, CancellationToken cancellationToken)
    {
        var picked = await locations.GetRandomAsync(map, count: 1, cancellationToken);
        return picked.FirstOrDefault()?.ToRoundDto();
    }

    public async Task<GuessResultDto?> SubmitGuessAsync(int locationId, GuessRequestDto guess, CancellationToken cancellationToken)
    {
        var location = await locations.GetByIdAsync(locationId, cancellationToken);
        if (location is null)
            return null;

        var actual = location.ToPoint();
        var result = guess.ToPoint() is { } point
            ? calculator.Calculate(point, actual)
            : GuessResult.NoGuess(actual);
        metrics.GuessScored(GameMode.Singleplayer, result.Score);

        return new GuessResultDto(
            ActualX: result.ActualLocation.X,
            ActualY: result.ActualLocation.Y,
                ActualFloor: result.ActualLocation.Floor,
            GuessFloor: result.HasGuess ? guess.Floor : null,
            DistanceUnits: location.DistanceUnitsOf(result),
            Score: result.Score,
            MaxScore: calculator.MaxScore,
            Tier: result.Tier.ToString());
    }
}
