using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum CreateLobbyError
{
    TooFewRounds,
}

public record CreateLobbyResult(LobbyDto? Lobby, CreateLobbyError? Error);

public enum JoinLobbyError
{
    NotFound,
    AlreadyStarted,
}

public record JoinLobbyResult(LobbyDto? Lobby, JoinLobbyError? Error);

public enum LeaveLobbyError
{
    NotFound,
    AlreadyStarted,
}

public interface ILobbyService
{
    Task<CreateLobbyResult> CreateAsync(int hostPlayerId, string? mapCode, int roundCount, CancellationToken cancellationToken);

    /// <summary>Throws <see cref="Exceptions.LobbyFullException"/> if the lobby is already at capacity.</summary>
    Task<JoinLobbyResult> JoinAsync(string joinCode, int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// Takes the player out of a lobby that is still waiting. The next player to have joined becomes host if
    /// the host leaves, and the lobby closes once nobody is left. Leaving a lobby the player isn't in, or one
    /// that has finished, does nothing. <c>null</c> when they're out.
    /// </summary>
    Task<LeaveLobbyError?> LeaveAsync(string joinCode, int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// Takes the players out of a lobby that hasn't started who joined before that time and aren't connected
    /// to it now, the same way as <see cref="LeaveAsync"/>. A player who joined later may still be connecting.
    /// </summary>
    Task RemoveDisconnectedAsync(int lobbyId, DateTime joinedBefore, CancellationToken cancellationToken);

    /// <summary>The caller's active (not yet finished) lobby, or <c>null</c> if they're not in one.</summary>
    Task<LobbyDto?> GetCurrentAsync(int playerId, CancellationToken cancellationToken);
}
