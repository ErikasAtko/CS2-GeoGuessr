using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

public interface IPlayerRepository
{
    /// <summary>The player with that id, with its <see cref="Player.Account"/> loaded, or <c>null</c>.</summary>
    Task<Player?> FindByIdAsync(int playerId, CancellationToken cancellationToken);

    /// <summary>
    /// The guest (a player without an <see cref="Account"/>) with this nickname, compared case-insensitively,
    /// or <c>null</c> if there is none. Registered players are never returned: only a password reaches them.
    /// </summary>
    Task<Player?> FindGuestByNicknameAsync(string nickname, CancellationToken cancellationToken);
}
