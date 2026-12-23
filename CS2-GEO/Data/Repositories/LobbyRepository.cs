using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data.Repositories;

public class LobbyRepository(GameDbContext db, QueryRepository<Lobby> lobbies, TimeProvider time) : ILobbyRepository
{
    public Task<Lobby?> GetByJoinCodeAsync(string joinCode, CancellationToken cancellationToken) =>
        lobbies.FindAsync(
            l => l.JoinCode == joinCode,
            q => q.Include(l => l.Members).ThenInclude(m => m.Player),
            cancellationToken);

    public Task<Lobby?> GetByIdAsync(int lobbyId, CancellationToken cancellationToken) =>
        lobbies.FindAsync(
            l => l.Id == lobbyId,
            q => q.Include(l => l.Members).ThenInclude(m => m.Player),
            cancellationToken);

    public Task<List<int>> GetWaitingIdsAsync(DateTime createdBefore, CancellationToken cancellationToken) =>
        GetIdsAsync(LobbyStatus.Waiting, createdBefore, cancellationToken);

    public Task<List<int>> GetInProgressIdsAsync(DateTime createdBefore, CancellationToken cancellationToken) =>
        GetIdsAsync(LobbyStatus.InProgress, createdBefore, cancellationToken);

    private Task<List<int>> GetIdsAsync(LobbyStatus status, DateTime createdBefore, CancellationToken cancellationToken) =>
        db.Lobbies
            .Where(l => l.Status == status && l.CreatedAt < createdBefore)
            .Select(l => l.Id)
            .ToListAsync(cancellationToken);

    public Task<int?> GetIdByJoinCodeAsync(string joinCode, CancellationToken cancellationToken) =>
        db.Lobbies.Where(l => l.JoinCode == joinCode).Select(l => (int?)l.Id).FirstOrDefaultAsync(cancellationToken);

    public Task<Lobby?> GetActiveForPlayerAsync(int playerId, CancellationToken cancellationToken) =>
        db.Lobbies
            .Where(l => l.Status != LobbyStatus.Finished && l.Members.Any(m => m.PlayerId == playerId))
            .Include(l => l.Members).ThenInclude(m => m.Player)
            .OrderByDescending(l => l.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<Lobby> CreateAsync(int hostPlayerId, string joinCode, string? mapCode, int roundCount, CancellationToken cancellationToken)
    {
        var now = time.GetUtcNow().UtcDateTime;
        var lobby = new Lobby
        {
            JoinCode = joinCode,
            HostPlayerId = hostPlayerId,
            MapCodes = mapCode is null ? [] : [mapCode],
            RoundCount = roundCount,
            CreatedAt = now,
        };
        lobby.Members.Add(new LobbyMembership { PlayerId = hostPlayerId, IsReady = true, JoinedAt = now });

        lobbies.Add(lobby);
        await lobbies.SaveChangesAsync(cancellationToken);

        // Reload so Members[].Player is populated for DTO mapping.
        return (await GetByJoinCodeAsync(joinCode, cancellationToken))!;
    }

    public async Task AddMemberAsync(int lobbyId, int playerId, CancellationToken cancellationToken)
    {
        db.LobbyMemberships.Add(new LobbyMembership { LobbyId = lobbyId, PlayerId = playerId, JoinedAt = time.GetUtcNow().UtcDateTime });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SetReadyAsync(LobbyMembership membership, bool ready, CancellationToken cancellationToken)
    {
        membership.IsReady = ready;
        await db.SaveChangesAsync(cancellationToken);
    }

    public Task SaveAsync(Lobby lobby, CancellationToken cancellationToken) =>
        db.SaveChangesAsync(cancellationToken);

    public async Task RemoveMembersAsync(Lobby lobby, IReadOnlyCollection<LobbyMembership> memberships, CancellationToken cancellationToken)
    {
        lobby.Members.RemoveAll(memberships.Contains);
        db.LobbyMemberships.RemoveRange(memberships);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task CloseWithoutResultsAsync(Lobby lobby, CancellationToken cancellationToken)
    {
        // The database deletes a match's rounds, guesses and participants together with it.
        db.Matches.RemoveRange(await db.Matches
            .Where(m => m.LobbyId == lobby.Id && m.Status == MatchStatus.InProgress)
            .ToListAsync(cancellationToken));

        lobby.Status = LobbyStatus.Finished;
        await RemoveMembersAsync(lobby, lobby.Members.ToList(), cancellationToken);
    }
}
