using CS2_GEO.Data.Entities;
using CS2_GEO.Exceptions;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace CS2_GEO.Data.Repositories;

public class AccountRepository(QueryRepository<Account> accounts) : IAccountRepository
{
    public Task<Account?> FindByNormalizedEmailAsync(string normalizedEmail, CancellationToken cancellationToken) =>
        accounts.FindAsync(a => a.NormalizedEmail == normalizedEmail, q => q.Include(a => a.Player), cancellationToken);

    public Task<Account?> FindByNormalizedUsernameAsync(string normalizedUsername, CancellationToken cancellationToken) =>
        accounts.FindAsync(a => a.NormalizedUsername == normalizedUsername, q => q.Include(a => a.Player), cancellationToken);

    public Task<Account?> FindByIdAsync(int accountId, CancellationToken cancellationToken) =>
        accounts.FindAsync(a => a.Id == accountId, q => q.Include(a => a.Player), cancellationToken);

    public async Task AddAsync(Account account, CancellationToken cancellationToken)
    {
        accounts.Add(account);
        try
        {
            await accounts.SaveChangesAsync(cancellationToken);
        }
        // The service checks the email and name are free first, but two registrations can both pass that
        // check; the unique indexes decide which one wins, and the index name says what was taken.
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } violation)
        {
            if (violation.ConstraintName == Account.UniqueEmailIndex)
                throw new EmailTakenException();
            throw new UsernameTakenException(account.Username);
        }
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken) => accounts.SaveChangesAsync(cancellationToken);
}
