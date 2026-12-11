using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum RegisterError
{
    InvalidEmail,
    InvalidUsername,
    InvalidPassword,
    EmailTaken,

    /// <summary>Another account has this username, or a guest plays under it as a nickname.</summary>
    UsernameTaken,
}

public record RegisterResult(AuthSessionDto? Session, RegisterError? Error);

public enum LoginError
{
    /// <summary>Unknown email or wrong password; deliberately not told apart, so emails can't be probed by logging in.</summary>
    InvalidCredentials,
}

public record LoginResult(AuthSessionDto? Session, LoginError? Error);

/// <summary>
/// What players do with their own account. Resetting a forgotten password isn't here: only developers can,
/// through <see cref="IPasswordResetService"/>.
/// </summary>
public interface IAccountService
{
    /// <summary>
    /// Creates an account with a new player and signs it in. Throws <see cref="Exceptions.EmailTakenException"/>
    /// or <see cref="Exceptions.UsernameTakenException"/> if a concurrent registration took the same email or
    /// username first.
    /// </summary>
    Task<RegisterResult> RegisterAsync(string email, string username, string password, CancellationToken cancellationToken);

    Task<LoginResult> LoginAsync(string email, string password, CancellationToken cancellationToken);

    Task<AccountDto?> GetAsync(int accountId, CancellationToken cancellationToken);
}
