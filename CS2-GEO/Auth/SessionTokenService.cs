using System.Security.Cryptography;
using System.Text;

namespace CS2_GEO.Auth;

public class SessionTokenService : ISessionTokenService
{
    private const int TokenBytes = 32;

    // 256 random bits can't be guessed, so they need no key stretching like a password does:
    // a plain SHA-256 is enough to make a stolen hash useless as a token.
    public string CreateToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(TokenBytes));

    public string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
