using System.Net.Mail;
using System.Text.RegularExpressions;

namespace CS2_GEO.Auth;

public partial class CredentialsPolicy : ICredentialsPolicy
{
    // Letters, digits and _ . - only: a username is shown to other players, so it shouldn't contain
    // spaces or look-alike characters that make two names hard to tell apart.
    [GeneratedRegex("^[A-Za-z0-9_.-]+$")]
    private static partial Regex UsernameCharacters();

    // Only the shape is checked: nothing is ever sent to the address, so whether it exists can't be known.
    // MailAddress also accepts forms like "Name <a@b.lt>", hence the comparison with what it parsed.
    public bool IsValidEmail(string email) =>
        email.Length <= AccountRules.EmailMaxLength
        && MailAddress.TryCreate(email, out var address)
        && address.Address == email
        && address.Host.Contains('.');

    public bool IsValidUsername(string username) =>
        username.Length is >= AccountRules.UsernameMinLength and <= AccountRules.UsernameMaxLength
        && UsernameCharacters().IsMatch(username);

    public bool IsValidPassword(string password) =>
        password.Length is >= AccountRules.PasswordMinLength and <= AccountRules.PasswordMaxLength
        && !string.IsNullOrWhiteSpace(password);
}
