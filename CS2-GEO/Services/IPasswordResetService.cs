namespace CS2_GEO.Services;

public enum PasswordResetResult
{
    Reset,
    AccountNotFound,
    InvalidPassword,
}

/// <summary>
/// Sets a new password for an account whose owner forgot theirs. Deliberately not reachable over HTTP: there is
/// no email delivery to prove who is asking, so a developer checks that by hand and runs the
/// <c>reset-password</c> command (see <see cref="Cli.ResetPasswordCommand"/>).
/// </summary>
public interface IPasswordResetService
{
    /// <summary>Replaces the password and signs the account out on every device.</summary>
    Task<PasswordResetResult> ResetAsync(string email, string newPassword, CancellationToken cancellationToken);
}
