using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

/// <summary>What the services need from stored accounts, without saying where they are stored (Dependency Inversion).</summary>
public interface IAccountRepository
{
    /// <summary>The account with that <see cref="Account.NormalizedEmail"/>, with its <see cref="Account.Player"/> loaded.</summary>
    Task<Account?> FindByNormalizedEmailAsync(string normalizedEmail, CancellationToken cancellationToken);

    /// <summary>The account with that <see cref="Account.NormalizedUsername"/>, with its <see cref="Account.Player"/> loaded.</summary>
    Task<Account?> FindByNormalizedUsernameAsync(string normalizedUsername, CancellationToken cancellationToken);

    /// <summary>The account with that id, with its <see cref="Account.Player"/> loaded.</summary>
    Task<Account?> FindByIdAsync(int accountId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves a new account together with its new <see cref="Account.Player"/>. Throws
    /// <see cref="Exceptions.EmailTakenException"/> or <see cref="Exceptions.UsernameTakenException"/> if another
    /// registration took the email or username first.
    /// </summary>
    Task AddAsync(Account account, CancellationToken cancellationToken);

    /// <summary>Saves changes made to an account loaded from this repository.</summary>
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
