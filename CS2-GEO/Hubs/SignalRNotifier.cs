using CS2_GEO.Dtos;
using CS2_GEO.Services;
using Microsoft.AspNetCore.SignalR;

namespace CS2_GEO.Hubs;

/// <summary>
/// Sends the services' messages to a lobby's group on <see cref="MultiplayerHub"/>. The message names are what the
/// frontend listens for (see useMultiplayer.ts).
/// </summary>
public class SignalRNotifier(IHubContext<MultiplayerHub> hub) : ILobbyNotifier, IMatchNotifier
{
    public Task LobbyUpdatedAsync(LobbyDto lobby) => SendAsync(lobby.Id, "LobbyUpdated", lobby);

    public Task MatchStartedAsync(int lobbyId, StartMatchResultDto match) => SendAsync(lobbyId, "MatchStarted", match);

    public Task PlayerGuessedAsync(int lobbyId, PlayerGuessedDto guess) => SendAsync(lobbyId, "PlayerGuessed", guess);

    public Task RoundCompletedAsync(int lobbyId, RoundCompletedDto round) => SendAsync(lobbyId, "RoundCompleted", round);

    public Task MatchFinishedAsync(int lobbyId, List<PlayerStandingDto> standings) => SendAsync(lobbyId, "MatchFinished", standings);

    private Task SendAsync(int lobbyId, string message, object payload) =>
        hub.Clients.Group(MultiplayerHub.GroupName(lobbyId)).SendAsync(message, payload);
}
