namespace CS2_GEO.Auth;

/// <summary>
/// Decides which emails, usernames and passwords an account may have. Stricter rules are a new implementation
/// registered in Program.cs, not an edit to the services that check them (Open/Closed).
/// </summary>
public interface ICredentialsPolicy
{
    bool IsValidEmail(string email);

    bool IsValidUsername(string username);

    bool IsValidPassword(string password);
}
