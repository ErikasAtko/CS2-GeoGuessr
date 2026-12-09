using CS2_GEO.Auth;

namespace CS2_GEO.Tests.Unit;

public class SessionTokenServiceTests
{
    private readonly SessionTokenService _tokens = new();

    [Fact]
    public void CreateToken_Is256BitsOfHex_AndNeverRepeats()
    {
        var first = _tokens.CreateToken();
        var second = _tokens.CreateToken();

        Assert.Matches("^[0-9A-F]{64}$", first);
        Assert.NotEqual(first, second);
    }

    // The stored hash is looked up by hashing the presented token again, so it must be deterministic.
    [Fact]
    public void Hash_SameToken_SameHash()
    {
        var token = _tokens.CreateToken();

        Assert.Equal(_tokens.Hash(token), _tokens.Hash(token));
    }

    [Fact]
    public void Hash_DiffersFromTheTokenAndBetweenTokens()
    {
        var first = _tokens.CreateToken();
        var second = _tokens.CreateToken();

        Assert.NotEqual(first, _tokens.Hash(first));
        Assert.NotEqual(_tokens.Hash(first), _tokens.Hash(second));
    }
}
