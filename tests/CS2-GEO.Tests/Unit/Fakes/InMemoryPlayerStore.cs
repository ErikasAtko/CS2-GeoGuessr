using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Exceptions;

namespace CS2_GEO.Tests.Unit.Fakes;

/// <summary>
/// Fake: players, accounts and sessions in lists, behind the three repositories that share them in the real
/// database. Assigns ids on save and enforces the unique email and username indexes the way PostgreSQL would.
/// </summary>
public class InMemoryPlayerStore : IPlayerRepository, IAccountRepository, IPlayerSessionRepository
{
    private readonly List<Player> _players = [];
    private readonly List<Account> _accounts = [];
    private readonly List<PlayerSession> _sessions = [];

    public IReadOnlyList<Player> Players => _players;
    public IReadOnlyList<PlayerSession> Sessions => _sessions;

    // Explicit: IAccountRepository has a FindByIdAsync with the same parameters.
    Task<Player?> IPlayerRepository.FindByIdAsync(int playerId, CancellationToken cancellationToken) =>
        Task.FromResult(_players.FirstOrDefault(p => p.Id == playerId));

    public Task<Player?> FindGuestByNicknameAsync(string nickname, CancellationToken cancellationToken) =>
        Task.FromResult(_players.FirstOrDefault(p => p.Account is null && string.Equals(p.Nickname, nickname, StringComparison.OrdinalIgnoreCase)));

    public Task<Account?> FindByNormalizedEmailAsync(string normalizedEmail, CancellationToken cancellationToken) =>
        Task.FromResult(_accounts.FirstOrDefault(a => a.NormalizedEmail == normalizedEmail));

    public Task<Account?> FindByNormalizedUsernameAsync(string normalizedUsername, CancellationToken cancellationToken) =>
        Task.FromResult(_accounts.FirstOrDefault(a => a.NormalizedUsername == normalizedUsername));

    public Task<Account?> FindByIdAsync(int accountId, CancellationToken cancellationToken) =>
        Task.FromResult(_accounts.FirstOrDefault(a => a.Id == accountId));

    public Task AddAsync(Account account, CancellationToken cancellationToken)
    {
        if (_accounts.Any(a => a.NormalizedEmail == account.NormalizedEmail))
            throw new EmailTakenException();
        if (_accounts.Any(a => a.NormalizedUsername == account.NormalizedUsername))
            throw new UsernameTakenException(account.Username);

        SavePlayer(account.Player);
        account.Id = _accounts.Count + 1;
        account.PlayerId = account.Player.Id;
        account.Player.Account = account;
        _accounts.Add(account);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task<PlayerSession?> FindByTokenHashAsync(string tokenHash, CancellationToken cancellationToken) =>
        Task.FromResult(_sessions.FirstOrDefault(s => s.TokenHash == tokenHash));

    public Task AddAsync(PlayerSession session, CancellationToken cancellationToken)
    {
        SavePlayer(session.Player);
        session.Id = _sessions.Count + 1;
        session.PlayerId = session.Player.Id;
        _sessions.Add(session);
        return Task.CompletedTask;
    }

    public Task DeleteAsync(int sessionId, CancellationToken cancellationToken)
    {
        _sessions.RemoveAll(s => s.Id == sessionId);
        return Task.CompletedTask;
    }

    public Task DeleteAllForPlayerAsync(int playerId, CancellationToken cancellationToken)
    {
        _sessions.RemoveAll(s => s.PlayerId == playerId);
        return Task.CompletedTask;
    }

    // A new player gets its id when first saved, like an identity column.
    private void SavePlayer(Player player)
    {
        if (player.Id != 0)
            return;

        player.Id = _players.Count + 1;
        _players.Add(player);
    }
}
