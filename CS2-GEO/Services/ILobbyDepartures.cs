namespace CS2_GEO.Services;

/// <summary>Decides when a player whose connection dropped counts as having left the lobby.</summary>
public interface ILobbyDepartures
{
    /// <summary>
    /// Called when a player's last connection to a lobby has dropped. Returns right away; the player is taken
    /// out later, unless they reconnect in time.
    /// </summary>
    void PlayerDisconnected(int lobbyId, int playerId);

    /// <summary>
    /// Called when a player has created or joined a lobby. Returns right away; the player is taken out later,
    /// unless they have connected to it by then.
    /// </summary>
    void PlayerJoined(int lobbyId, int playerId);
}
