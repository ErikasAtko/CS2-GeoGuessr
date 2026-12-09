using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data.Repositories;

public class PlayerRepository(QueryRepository<Player> players) : IPlayerRepository
{
    private const string LikeEscape = "\\";

    public Task<Player?> FindByIdAsync(int playerId, CancellationToken cancellationToken) =>
        players.FindAsync(p => p.Id == playerId, q => q.Include(p => p.Account), cancellationToken);

    // ILIKE for case-insensitivity, with the pattern characters escaped: otherwise a nickname of "%"
    // would match, and reclaim, any guest at all.
    public Task<Player?> FindGuestByNicknameAsync(string nickname, CancellationToken cancellationToken) =>
        players.FindAsync(p => p.Account == null && EF.Functions.ILike(p.Nickname, EscapeLikePattern(nickname), LikeEscape), cancellationToken);

    private static string EscapeLikePattern(string value) =>
        value.Replace(LikeEscape, LikeEscape + LikeEscape).Replace("%", LikeEscape + "%").Replace("_", LikeEscape + "_");
}
