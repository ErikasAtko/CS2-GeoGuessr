namespace CS2_GEO.Auth;

/// <summary>Decides which emails, usernames and passwords an account may have.</summary>
public interface ICredentialsPolicy
{
    bool IsValidEmail(string email);

    bool IsValidUsername(string username);

    bool IsValidPassword(string password);
}
