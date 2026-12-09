using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using Microsoft.AspNetCore.Identity;

namespace CS2_GEO.Services;

public class PasswordResetService(
    IAccountRepository accounts,
    ISessionService sessions,
    ICredentialsPolicy credentials,
    IPasswordHasher<Account> passwordHasher) : IPasswordResetService
{
    public async Task<PasswordResetResult> ResetAsync(string email, string newPassword, CancellationToken cancellationToken)
    {
        // The same rules as registration: a developer-chosen password is no exception.
        if (!credentials.IsValidPassword(newPassword))
            return PasswordResetResult.InvalidPassword;

        var account = await accounts.FindByNormalizedEmailAsync(AccountRules.NormalizeEmail(email.Trim()), cancellationToken);
        if (account is null)
            return PasswordResetResult.AccountNotFound;

        account.PasswordHash = passwordHasher.HashPassword(account, newPassword);
        await accounts.SaveChangesAsync(cancellationToken);

        // Whoever knew the old password (maybe not the owner) shouldn't stay signed in.
        await sessions.RevokeAllAsync(account.PlayerId, cancellationToken);
        return PasswordResetResult.Reset;
    }
}
