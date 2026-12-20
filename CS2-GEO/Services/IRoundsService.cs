using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum RoundGuessError
{
    LocationNotFound,
    NoSuchFloor,
}

public record RoundGuessResult(GuessResultDto? Result, RoundGuessError? Error);

public interface IRoundsService
{
    Task<RoundDto?> GetRandomRoundAsync(string? map, CancellationToken cancellationToken);

    Task<RoundGuessResult> SubmitGuessAsync(int locationId, GuessRequestDto guess, CancellationToken cancellationToken);
}
