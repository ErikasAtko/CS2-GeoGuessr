using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum ChangeMapsError
{
    NotFound,
    NotHost,
    AlreadyStarted,
    NoMaps,
    UnplayableMaps,
}

public record ChangeMapsResult(LobbyDto? Lobby, ChangeMapsError? Error, IReadOnlyList<string>? UnplayableMaps = null);

public interface ILobbyMapsService
{
    Task<ChangeMapsResult> ChangeMapsAsync(string joinCode, int playerId, IReadOnlyCollection<string> mapCodes, CancellationToken cancellationToken);
}
