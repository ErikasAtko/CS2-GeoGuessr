using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum NewGameError
{
    TooFewRounds,
    NoLocationsFound,
    UnplayableMaps,
}

public record NewGameResult(GameDto? Game, NewGameError? Error, IReadOnlyList<string>? UnplayableMaps = null);

public enum SummaryError
{
    NoGuesses,
    DuplicateGuess,
    IncompleteGuess,
    NoSuchFloor,
    LocationNotFound,
}

public record SummaryResult(GameSummaryDto? Summary, SummaryError? Error, int? MissingLocationId = null);

public interface IGamesService
{
    Task<NewGameResult> CreateNewGameAsync(IReadOnlyCollection<string> mapCodes, int rounds, CancellationToken cancellationToken);

    Task<SummaryResult> BuildSummaryAsync(GameSummaryRequestDto request, CancellationToken cancellationToken);
}
