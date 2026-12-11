namespace CS2_GEO.Services;

/// <summary>Bound from the "Lobbies" configuration section.</summary>
public class LobbyOptions
{
    public const string SectionName = "Lobbies";

    /// <summary>
    /// How long a player whose tab closed still stays in a lobby that hasn't started. A page reload or a short
    /// network drop also disconnects, and the player is back well within this.
    /// </summary>
    public TimeSpan ReconnectGrace { get; set; } = TimeSpan.FromSeconds(5);

    /// <summary>
    /// After a restart, how long the players already in such lobbies get to reconnect. SignalR's automatic
    /// reconnect tries again after 0, 2, 10 and 30 seconds, so an open tab is back within about 42.
    /// </summary>
    public TimeSpan RestartGrace { get; set; } = TimeSpan.FromSeconds(45);
}
