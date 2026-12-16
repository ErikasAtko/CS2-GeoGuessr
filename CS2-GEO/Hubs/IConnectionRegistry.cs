using CS2_GEO.Services;

namespace CS2_GEO.Hubs;

/// <summary>
/// The hub's side of <see cref="ILobbyPresence"/>: records which lobby and player each live connection belongs to.
/// </summary>
public interface IConnectionRegistry : ILobbyPresence
{
    void Add(string connectionId, int lobbyId, int playerId);

    /// <summary>What the connection belonged to, or <c>null</c> if it never joined a lobby.</summary>
    (int LobbyId, int PlayerId)? Remove(string connectionId);
}
