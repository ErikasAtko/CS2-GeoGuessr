using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

public class SessionService(
    IPlayerSessionRepository sessions,
    ISessionTokenService tokens,
    IOptions<PlayerSessionOptions> options,
    TimeProvider time) : ISessionService
{
    public async Task<IssuedSession> IssueAsync(Player player, CancellationToken cancellationToken)
    {
        var token = tokens.CreateToken();
        var now = time.GetUtcNow().UtcDateTime;
        var session = new PlayerSession
        {
            Player = player,
            TokenHash = tokens.Hash(token),
            CreatedAt = now,
            ExpiresAt = now + options.Value.Lifetime,
        };

        await sessions.AddAsync(session, cancellationToken);
        return new IssuedSession(token, session.ExpiresAt);
    }

    public async Task<SessionIdentity?> ResolveAsync(string token, CancellationToken cancellationToken)
    {
        var session = await sessions.FindByTokenHashAsync(tokens.Hash(token), cancellationToken);
        if (session is null)
            return null;

        if (session.ExpiresAt <= time.GetUtcNow().UtcDateTime)
        {
            // Nobody can use it any more, so it's removed the first time someone tries.
            await sessions.DeleteAsync(session.Id, cancellationToken);
            return null;
        }

        return new SessionIdentity(session.Id, session.PlayerId, session.Player.Nickname, session.Player.Account?.Id);
    }

    public Task RevokeAsync(int sessionId, CancellationToken cancellationToken) =>
        sessions.DeleteAsync(sessionId, cancellationToken);

    public Task RevokeAllAsync(int playerId, CancellationToken cancellationToken) =>
        sessions.DeleteAllForPlayerAsync(playerId, cancellationToken);
}
