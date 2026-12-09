using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data.Repositories;

public class PlayerSessionRepository(QueryRepository<PlayerSession> sessions) : IPlayerSessionRepository
{
    public Task<PlayerSession?> FindByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        sessions.FindAsync(s => s.TokenHash == tokenHash, q => q.Include(s => s.Player).ThenInclude(p => p.Account), cancellationToken);

    public async Task AddAsync(PlayerSession session, CancellationToken cancellationToken)
    {
        sessions.Add(session);
        await sessions.SaveChangesAsync(cancellationToken);
    }

    public Task DeleteAsync(int sessionId, CancellationToken cancellationToken) =>
        sessions.DeleteAsync(s => s.Id == sessionId, cancellationToken);

    public Task DeleteAllForPlayerAsync(int playerId, CancellationToken cancellationToken) =>
        sessions.DeleteAsync(s => s.PlayerId == playerId, cancellationToken);
}
