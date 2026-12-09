using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

/// <summary>What the services need from stored sessions, without saying where they are stored (Dependency Inversion).</summary>
public interface IPlayerSessionRepository
{
    /// <summary>
    /// The session with that token hash, with its <see cref="PlayerSession.Player"/> and the player's
    /// <see cref="Player.Account"/> loaded, or <c>null</c> if there is none. Expired sessions are returned too.
    /// </summary>
    Task<PlayerSession?> FindByTokenHashAsync(string tokenHash, CancellationToken cancellationToken);

    /// <summary>Saves a new session, and its <see cref="PlayerSession.Player"/> too if that player is new.</summary>
    Task AddAsync(PlayerSession session, CancellationToken cancellationToken);

    Task DeleteAsync(int sessionId, CancellationToken cancellationToken);

    /// <summary>Deletes every session of that player, on every device.</summary>
    Task DeleteAllForPlayerAsync(int playerId, CancellationToken cancellationToken);
}
