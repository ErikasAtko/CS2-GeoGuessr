namespace CS2_GEO.Auth;

/// <summary>
/// Limits on emails, usernames and passwords. Constants rather than configuration, because the email and
/// username lengths are also database column sizes (see <see cref="Data.GameDbContext"/>).
/// </summary>
public static class AccountRules
{
    // The longest address SMTP can deliver to (RFC 5321).
    public const int EmailMaxLength = 254;

    public const int UsernameMinLength = 3;
    public const int UsernameMaxLength = 32;

    public const int PasswordMinLength = 8;

    // An upper bound keeps one request from making the server hash megabytes of "password".
    public const int PasswordMaxLength = 128;

    /// <summary>The form used for case-insensitive comparison and the unique index.</summary>
    public static string NormalizeEmail(string email) => email.ToUpperInvariant();

    /// <summary>The form used for case-insensitive comparison and the unique index.</summary>
    public static string NormalizeUsername(string username) => username.ToUpperInvariant();
}
