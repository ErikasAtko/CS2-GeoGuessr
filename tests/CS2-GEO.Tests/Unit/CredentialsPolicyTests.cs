using CS2_GEO.Auth;

namespace CS2_GEO.Tests.Unit;

public class CredentialsPolicyTests
{
    private readonly CredentialsPolicy _policy = new();

    [Theory]
    [InlineData("ieva@example.com")]
    [InlineData("first.last+cs2@mail.example.lt")]
    public void IsValidEmail_Allowed(string email) => Assert.True(_policy.IsValidEmail(email));

    [Theory]
    [InlineData("")]
    [InlineData("ieva")]
    [InlineData("ieva@")]
    [InlineData("@example.com")]
    [InlineData("ieva@localhost")] // no domain an outside address could have
    [InlineData("two words@example.com")]
    [InlineData("Ieva <ieva@example.com>")] // a display name, not just the address
    public void IsValidEmail_Rejected(string email) => Assert.False(_policy.IsValidEmail(email));

    [Fact]
    public void IsValidEmail_LongerThanTheMaximum_Rejected() =>
        Assert.False(_policy.IsValidEmail(new string('a', AccountRules.EmailMaxLength) + "@example.com"));

    [Theory]
    [InlineData("abc")] // shortest allowed
    [InlineData("s1mple")]
    [InlineData("Zywoo_.-99")]
    [InlineData("abcdefghijklmnopqrstuvwxyz012345")] // 32, longest allowed
    public void IsValidUsername_Allowed(string username) => Assert.True(_policy.IsValidUsername(username));

    [Theory]
    [InlineData("")]
    [InlineData("ab")] // too short
    [InlineData("abcdefghijklmnopqrstuvwxyz0123456")] // 33, too long
    [InlineData("two words")]
    [InlineData("name%")]
    [InlineData("ĄČĘ")] // look-alikes of other names
    public void IsValidUsername_Rejected(string username) => Assert.False(_policy.IsValidUsername(username));

    [Theory]
    [InlineData("12345678")] // shortest allowed
    [InlineData("correct horse battery staple")]
    public void IsValidPassword_Allowed(string password) => Assert.True(_policy.IsValidPassword(password));

    [Theory]
    [InlineData("")]
    [InlineData("1234567")] // too short
    [InlineData("        ")] // only spaces
    public void IsValidPassword_Rejected(string password) => Assert.False(_policy.IsValidPassword(password));

    [Fact]
    public void IsValidPassword_LongerThanTheMaximum_Rejected() =>
        Assert.False(_policy.IsValidPassword(new string('a', AccountRules.PasswordMaxLength + 1)));
}
