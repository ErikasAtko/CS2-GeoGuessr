using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;

namespace CS2_GEO.Services;

public class LobbyMapsService(ILobbyRepository lobbies, IMapRepository maps, ILobbyGate gate, ILobbyNotifier notifier) : ILobbyMapsService
{
    public async Task<ChangeMapsResult> ChangeMapsAsync(string joinCode, int playerId, IReadOnlyCollection<string> mapCodes, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return new ChangeMapsResult(null, ChangeMapsError.NotFound);

        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        if (lobby.HostPlayerId != playerId)
            return new ChangeMapsResult(null, ChangeMapsError.NotHost);
        if (lobby.Status != LobbyStatus.Waiting)
            return new ChangeMapsResult(null, ChangeMapsError.AlreadyStarted);

        var codes = mapCodes.Distinct().ToList();
        if (codes.Count == 0)
            return new ChangeMapsResult(null, ChangeMapsError.NoMaps);

        var playable = (await maps.GetAllAsync(cancellationToken))
            .Where(m => m.LocationCount > 0)
            .Select(m => m.Map.Code)
            .ToHashSet();
        var unplayable = codes.Where(code => !playable.Contains(code)).ToList();
        if (unplayable.Count > 0)
            return new ChangeMapsResult(null, ChangeMapsError.UnplayableMaps, unplayable);

        lobby.ChangeMaps(codes);
        await lobbies.SetMapCodesAsync(lobby, CancellationToken.None);

        var dto = lobby.ToLobbyDto();
        await notifier.LobbyUpdatedAsync(dto);

        return new ChangeMapsResult(dto, null);
    }
}
