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

    /// <summary>
    /// How long a player who has just created or joined a lobby has to open their live connection to it. Whoever
    /// never does is taken out, so they can't keep the lobby waiting on a player who isn't there.
    /// </summary>
    public TimeSpan FirstConnectGrace { get; set; } = TimeSpan.FromSeconds(15);

    /// <summary>
    /// How long a lobby whose match is running may have nobody connected before it closes and the match is thrown
    /// away. Longer than <see cref="ReconnectGrace"/>, because that can't be undone and a network drop can hit
    /// everyone at once.
    /// </summary>
    public TimeSpan AbandonedMatchGrace { get; set; } = TimeSpan.FromSeconds(30);
}
