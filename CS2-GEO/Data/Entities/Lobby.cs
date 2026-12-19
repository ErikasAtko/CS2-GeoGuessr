namespace CS2_GEO.Data.Entities;

public enum LobbyStatus
{
    Waiting,
    InProgress,
    Finished,
}

public class Lobby
{
    public int Id { get; set; }
    public string JoinCode { get; set; } = "";
    public int HostPlayerId { get; set; }
    public Player HostPlayer { get; set; } = null!;
    public LobbyStatus Status { get; set; } = LobbyStatus.Waiting;
    public List<string> MapCodes { get; set; } = new();
    public int RoundCount { get; set; } = 5;
    public int MaxPlayers { get; set; } = 8;
    public DateTime CreatedAt { get; set; }

    public List<LobbyMembership> Members { get; set; } = new();

    /// <summary>The fewest players a match can start with.</summary>
    public const int MinPlayers = 2;

    public bool HasEnoughPlayers() => Members.Count >= MinPlayers;

    public bool CountsAsReady(LobbyMembership member) => member.PlayerId == HostPlayerId || member.IsReady;

    public bool EveryoneReady() => Members.All(CountsAsReady);

    public void ChangeMaps(IReadOnlyCollection<string> mapCodes)
    {
        MapCodes = mapCodes.Distinct().ToList();
        UnreadyAllButHost();
    }

    /// <summary>Opens a finished lobby again for a rematch with the same members and maps, everyone but the host not ready.</summary>
    public void Reopen()
    {
        Status = LobbyStatus.Waiting;
        UnreadyAllButHost();
    }

    private void UnreadyAllButHost()
    {
        foreach (var member in Members.Where(m => m.PlayerId != HostPlayerId))
            member.IsReady = false;
    }
}

/// <summary>One player's membership in a lobby: when they joined and whether they're ready to start.</summary>
public class LobbyMembership
{
    public int Id { get; set; }
    public int LobbyId { get; set; }
    public Lobby Lobby { get; set; } = null!;
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;
    public bool IsReady { get; set; }
    public DateTime JoinedAt { get; set; }
}
