using CS2_GEO.Data.Entities;

namespace CS2_GEO.Services;

/// <summary>A newly issued session: the token is only ever available here, since just its hash is stored.</summary>
public record IssuedSession(string Token, DateTime ExpiresAt);

/// <summary>Who a valid session token belongs to. <see cref="AccountId"/> is <c>null</c> for a guest.</summary>
public record SessionIdentity(int SessionId, int PlayerId, string Nickname, int? AccountId);

/// <summary>Issues, checks and revokes the session tokens that identify both guests and registered players.</summary>
public interface ISessionService
{
    /// <summary>Starts a session for <paramref name="player"/>, saving the player too if it is new.</summary>
    Task<IssuedSession> IssueAsync(Player player, CancellationToken cancellationToken);

    /// <summary>Who the token belongs to, or <c>null</c> if it is unknown, revoked or expired.</summary>
    Task<SessionIdentity?> ResolveAsync(string token, CancellationToken cancellationToken);

    Task RevokeAsync(int sessionId, CancellationToken cancellationToken);

    /// <summary>Signs the player out everywhere, e.g. after a password reset.</summary>
    Task RevokeAllAsync(int playerId, CancellationToken cancellationToken);
}
