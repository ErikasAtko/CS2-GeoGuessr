using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

/// <summary>What the services need from stored lobbies, without saying where they are stored (Dependency Inversion).</summary>
public interface ILobbyRepository
{
    /// <summary>The lobby for a join code, with <see cref="Lobby.Members"/> and their players loaded, or <c>null</c> if unknown.</summary>
    Task<Lobby?> GetByJoinCodeAsync(string joinCode, CancellationToken cancellationToken);

    /// <summary>The lobby with that id, with <see cref="Lobby.Members"/> and their players loaded, or <c>null</c> if unknown.</summary>
    Task<Lobby?> GetByIdAsync(int lobbyId, CancellationToken cancellationToken);

    /// <summary>Ids of the lobbies created before that time whose match hasn't started.</summary>
    Task<List<int>> GetWaitingIdsAsync(DateTime createdBefore, CancellationToken cancellationToken);

    /// <summary>Ids of the lobbies created before that time whose match is running.</summary>
    Task<List<int>> GetInProgressIdsAsync(DateTime createdBefore, CancellationToken cancellationToken);

    /// <summary>
    /// Just the id for a join code, without loading or tracking the lobby. Callers use it to take the
    /// lobby's lock before reading its state: once EF tracks an entity, querying it again inside the
    /// lock returns the cached values instead of what another request just wrote.
    /// </summary>
    Task<int?> GetIdByJoinCodeAsync(string joinCode, CancellationToken cancellationToken);

    /// <summary>
    /// The player's most recent lobby that hasn't finished (Waiting or InProgress), with
    /// <see cref="Lobby.Members"/> and their players loaded, or <c>null</c> if they're not in one.
    /// </summary>
    Task<Lobby?> GetActiveForPlayerAsync(int playerId, CancellationToken cancellationToken);

    /// <summary>Creates a lobby with the given player as host and already-joined member.</summary>
    Task<Lobby> CreateAsync(int hostPlayerId, string joinCode, string? mapCode, int roundCount, CancellationToken cancellationToken);

    Task AddMemberAsync(int lobbyId, int playerId, CancellationToken cancellationToken);

    Task SetReadyAsync(LobbyMembership membership, bool ready, CancellationToken cancellationToken);

    /// <summary>Saves what changed on a lobby loaded by this repository, such as <see cref="Lobby.ChangeMaps"/> or <see cref="Lobby.Reopen"/>.</summary>
    Task SaveAsync(Lobby lobby, CancellationToken cancellationToken);

    /// <summary>
    /// Removes memberships from a lobby loaded by this repository, and saves that together with whatever else
    /// changed on the lobby (a new host, its status).
    /// </summary>
    Task RemoveMembersAsync(Lobby lobby, IReadOnlyCollection<LobbyMembership> memberships, CancellationToken cancellationToken);

    /// <summary>
    /// Finishes a lobby loaded by this repository, takes everyone out of it and deletes its running match with its
    /// rounds, guesses and scores, all in one save. Matches it finished earlier stay.
    /// </summary>
    Task CloseWithoutResultsAsync(Lobby lobby, CancellationToken cancellationToken);
}
