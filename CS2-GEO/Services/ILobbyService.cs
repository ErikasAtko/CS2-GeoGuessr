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

public enum SetReadyError
{
    NotFound,
    NotAMember,
    AlreadyStarted,
}

public record SetReadyResult(LobbyDto? Lobby, SetReadyError? Error);

public enum ReopenLobbyError
{
    NotFound,
    NotHost,
    AlreadyStarted,
}

public record ReopenLobbyResult(LobbyDto? Lobby, ReopenLobbyError? Error);

public interface ILobbyService
{
    Task<CreateLobbyResult> CreateAsync(int hostPlayerId, string? mapCode, int roundCount, CancellationToken cancellationToken);

    /// <summary>Throws <see cref="Exceptions.LobbyFullException"/> if the lobby is already at capacity.</summary>
    Task<JoinLobbyResult> JoinAsync(string joinCode, int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// Takes the player out of a lobby that is waiting or whose match has finished, but not out of a running
    /// match. The next player to have joined becomes host if the host leaves, and the lobby closes once nobody is
    /// left. Leaving a lobby the player isn't in does nothing. <c>null</c> when they're out.
    /// </summary>
    Task<LeaveLobbyError?> LeaveAsync(string joinCode, int playerId, CancellationToken cancellationToken);

    Task<SetReadyResult> SetReadyAsync(string joinCode, int playerId, bool ready, CancellationToken cancellationToken);

    /// <summary>
    /// The host opens the lobby again after its match finished, for a rematch with the same members and maps.
    /// Reopening a lobby that is already waiting does nothing.
    /// </summary>
    Task<ReopenLobbyResult> ReopenAsync(string joinCode, int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// Takes the players out of a lobby that hasn't started who are past their grace period and aren't connected
    /// to it now, the same way as <see cref="LeaveAsync"/>.
    /// </summary>
    /// <param name="lobbyId">The lobby to clear.</param>
    /// <param name="joinedBefore">A player who joined later than this may still be connecting, and stays.</param>
    /// <param name="graceIsOver">
    /// Whether a player, by id, has had their time to reconnect. Being offline right now isn't enough: the player
    /// may be in the middle of a page reload.
    /// </param>
    /// <param name="cancellationToken">Cancels the wait for the lobby's lock and the reads, not the removal.</param>
    Task RemoveDisconnectedAsync(int lobbyId, DateTime joinedBefore, Func<int, bool> graceIsOver, CancellationToken cancellationToken);

    /// <summary>
    /// Closes a lobby whose match is running if nobody is connected to it now. The match never finished, so it is
    /// deleted instead of counting in anyone's statistics; matches the lobby finished earlier stay. Does nothing if
    /// someone is connected or no match is running.
    /// </summary>
    /// <returns>Whether the lobby was closed.</returns>
    Task<bool> CloseIfAbandonedAsync(int lobbyId, CancellationToken cancellationToken);

    /// <summary>The caller's active (not yet finished) lobby, or <c>null</c> if they're not in one.</summary>
    Task<LobbyDto?> GetCurrentAsync(int playerId, CancellationToken cancellationToken);
}
