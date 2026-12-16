using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

public class LiveGamesRepository(GameDbContext db) : ILiveGamesRepository
{
    public int CountUnfinishedLobbies(IReadOnlyCollection<int> lobbyIds) =>
        db.Lobbies.Count(l => lobbyIds.Contains(l.Id) && l.Status != LobbyStatus.Finished);

    public int CountMatchesInProgress(IReadOnlyCollection<int> lobbyIds) =>
        db.Matches.Count(m => lobbyIds.Contains(m.LobbyId) && m.Status == MatchStatus.InProgress);
}
