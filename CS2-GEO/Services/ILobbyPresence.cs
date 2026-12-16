namespace CS2_GEO.Services;

/// <summary>
/// Who is online right now, without saying how that is known (Dependency Inversion). Read-only: only the hub,
/// which sees connections come and go, can change it (Interface Segregation, see
/// <see cref="Hubs.IConnectionRegistry"/>).
/// </summary>
public interface ILobbyPresence
{
    /// <summary>Players in a lobby with at least one live connection, each listed once.</summary>
    HashSet<int> OnlinePlayers(int lobbyId);

    /// <summary>Lobbies that at least one player is connected to right now.</summary>
    HashSet<int> ConnectedLobbies();
}
