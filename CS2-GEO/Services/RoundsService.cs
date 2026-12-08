using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;

namespace CS2_GEO.Services;

public class RoundsService(ILocationRepository locations, IScoreCalculator calculator) : IRoundsService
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

        var result = calculator.Calculate(new Point(guess.X, guess.Y), location.ToPoint());

        return new GuessResultDto(
            ActualX: result.ActualLocation.X,
            ActualY: result.ActualLocation.Y,
            DistanceUnits: location.ToMapUnits(result.Distance),
            Score: result.Score,
            MaxScore: calculator.MaxScore,
            Tier: result.Tier.ToString());
    }
}
