namespace CS2_GEO.Auth;

/// <summary>Creates session tokens and the one-way hash that is stored in their place.</summary>
public interface ISessionTokenService
{
    string CreateToken();

    /// <summary>The same token always gives the same hash, so a presented token can be looked up by it.</summary>
    string Hash(string token);
}
