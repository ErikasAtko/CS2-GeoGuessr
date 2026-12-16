using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using Microsoft.AspNetCore.Identity;

namespace CS2_GEO.Services;

public class AccountService(
    IAccountRepository accounts,
    IPlayerRepository players,
    ISessionService sessions,
    ICredentialsPolicy credentials,
    IPasswordHasher<Account> passwordHasher,
    IPlayerNameGate names,
    TimeProvider time) : IAccountService
{
    public async Task<RegisterResult> RegisterAsync(string email, string username, string password, CancellationToken cancellationToken)
    {
        // A request body missing a field still binds, with null (see GuestSessionService).
        email = email?.Trim() ?? "";
        username = username?.Trim() ?? "";
        password ??= "";

        if (!credentials.IsValidEmail(email))
            return new RegisterResult(null, RegisterError.InvalidEmail);
        if (!credentials.IsValidUsername(username))
            return new RegisterResult(null, RegisterError.InvalidUsername);
        if (!credentials.IsValidPassword(password))
            return new RegisterResult(null, RegisterError.InvalidPassword);

        var normalizedEmail = AccountRules.NormalizeEmail(email);
        if (await accounts.FindByNormalizedEmailAsync(normalizedEmail, cancellationToken) is not null)
            return new RegisterResult(null, RegisterError.EmailTaken);

        var now = time.GetUtcNow().UtcDateTime;
        var account = new Account
        {
            Email = email,
            NormalizedEmail = normalizedEmail,
            Username = username,
            NormalizedUsername = AccountRules.NormalizeUsername(username),
            CreatedAt = now,
            // A registered player always starts fresh, with no guest history: a guest's name may have been
            // typed by anyone, so nobody can claim one by registering it.
            Player = new Player { Nickname = username, CreatedAt = now },
        };
        // Hashed before taking the name's lock, so the slow part doesn't keep anyone else waiting.
        account.PasswordHash = passwordHasher.HashPassword(account, password);

        // Held from the checks until the account is saved: a guest sign-in with this name can't slip in
        // between, it waits and then finds the name taken (see GuestSessionService).
        using (await names.AcquireAsync(username, cancellationToken))
        {
            if (await accounts.FindByNormalizedUsernameAsync(account.NormalizedUsername, cancellationToken) is not null)
                return new RegisterResult(null, RegisterError.UsernameTaken);

            // A guest already plays under this name. Registering it would put two players with one name in
            // lobbies, and lock the guest out once their token expires: from then on their nickname would
            // belong to the account.
            if (await players.FindGuestByNicknameAsync(username, cancellationToken) is not null)
                return new RegisterResult(null, RegisterError.UsernameTaken);

            await accounts.AddAsync(account, cancellationToken);
        }

        return new RegisterResult(await SignInAsync(account, cancellationToken), null);
    }

    public async Task<LoginResult> LoginAsync(string email, string password, CancellationToken cancellationToken)
    {
        email = email?.Trim() ?? "";
        password ??= "";

        var account = await accounts.FindByNormalizedEmailAsync(AccountRules.NormalizeEmail(email), cancellationToken);
        if (account is null)
        {
            // Hash anyway, so an unknown email takes as long to reject as a wrong password and
            // response times don't reveal which emails are registered.
            passwordHasher.HashPassword(new Account(), password);
            return new LoginResult(null, LoginError.InvalidCredentials);
        }

        var verification = passwordHasher.VerifyHashedPassword(account, account.PasswordHash, password);
        if (verification == PasswordVerificationResult.Failed)
            return new LoginResult(null, LoginError.InvalidCredentials);

        // The hasher's settings got stronger since this hash was made: store the password the new way
        // now, while it's known.
        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            account.PasswordHash = passwordHasher.HashPassword(account, password);
            await accounts.SaveChangesAsync(cancellationToken);
        }

        return new LoginResult(await SignInAsync(account, cancellationToken), null);
    }

    public async Task<AccountDto?> GetAsync(int accountId, CancellationToken cancellationToken)
    {
        var account = await accounts.FindByIdAsync(accountId, cancellationToken);
        return account is null ? null : new AccountDto(account.Id, account.PlayerId, account.Username, account.Email, account.CreatedAt);
    }

    private async Task<AuthSessionDto> SignInAsync(Account account, CancellationToken cancellationToken)
    {
        var session = await sessions.IssueAsync(account.Player, cancellationToken);
        return new AuthSessionDto(account.Id, account.Player.Id, account.Username, account.Email, session.Token, session.ExpiresAt);
    }
}
