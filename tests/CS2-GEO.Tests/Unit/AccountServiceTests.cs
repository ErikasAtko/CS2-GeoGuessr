using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Exceptions;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// AccountService with the in-memory store instead of the database. The session service, the
// credentials rules and the password hasher are the real ones: they're fast and deterministic, so
// replacing them would only tie the tests to how the service calls them. Stubs stand in where a
// test needs something the real ones can't do on demand (a lost race, an outdated hash).
public class AccountServiceTests
{
    private const string Email = "ieva@example.com";
    private const string Password = "hunter2-hunter2";

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryPlayerStore _store = new();
    private readonly ManualTimeProvider _time = new();
    private readonly SessionService _sessions;

    public AccountServiceTests() =>
        _sessions = new SessionService(_store, new SessionTokenService(), Options.Create(new PlayerSessionOptions()), _time);

    private AccountService CreateService(IPasswordHasher<Account>? hasher = null) =>
        new(_store, _store, _sessions, new CredentialsPolicy(), hasher ?? new PasswordHasher<Account>(), new PlayerNameGate(), _time);

    private Task<RegisterResult> RegisterIevaAsync(AccountService? service = null) =>
        (service ?? CreateService()).RegisterAsync(Email, "Ieva", Password, Cancellation);

    [Fact]
    public async Task Register_ValidCredentials_CreatesAPlayerAndSignsIn()
    {
        var result = await RegisterIevaAsync();

        Assert.Null(result.Error);
        var session = result.Session!;
        Assert.Equal("Ieva", session.Username);
        Assert.Equal(Email, session.Email);
        var player = Assert.Single(_store.Players);
        Assert.Equal(player.Id, session.PlayerId);
        Assert.Equal("Ieva", player.Nickname);
        Assert.Equal(player.Id, (await _sessions.ResolveAsync(session.Token, Cancellation))!.PlayerId);
    }

    [Fact]
    public async Task Register_StoresAHashNotThePassword()
    {
        await RegisterIevaAsync();

        var account = (await _store.FindByNormalizedEmailAsync(AccountRules.NormalizeEmail(Email), Cancellation))!;
        Assert.DoesNotContain(Password, account.PasswordHash);
    }

    [Fact]
    public async Task Register_ValuesWithSurroundingSpaces_AreTrimmed()
    {
        var result = await CreateService().RegisterAsync($"  {Email} ", "  Ieva  ", Password, Cancellation);

        Assert.Equal("Ieva", result.Session!.Username);
        Assert.Equal(Email, result.Session.Email);
    }

    // null: a request body missing the field still binds, because System.Text.Json doesn't enforce
    // non-nullable reference types.
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-an-email")]
    public async Task Register_InvalidEmail_ReturnsInvalidEmail(string? email)
    {
        var result = await CreateService().RegisterAsync(email!, "Ieva", Password, Cancellation);

        Assert.Equal(RegisterError.InvalidEmail, result.Error);
        Assert.Empty(_store.Players);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("ab")]
    [InlineData("two words")]
    public async Task Register_InvalidUsername_ReturnsInvalidUsername(string? username)
    {
        var result = await CreateService().RegisterAsync(Email, username!, Password, Cancellation);

        Assert.Equal(RegisterError.InvalidUsername, result.Error);
        Assert.Empty(_store.Players);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("short")]
    public async Task Register_InvalidPassword_ReturnsInvalidPassword(string? password)
    {
        var result = await CreateService().RegisterAsync(Email, "Ieva", password!, Cancellation);

        Assert.Equal(RegisterError.InvalidPassword, result.Error);
        Assert.Empty(_store.Players);
    }

    [Fact]
    public async Task Register_EmailTakenInAnotherCase_ReturnsEmailTaken()
    {
        var service = CreateService();
        await RegisterIevaAsync(service);

        var result = await service.RegisterAsync(Email.ToUpperInvariant(), "Someone_else", Password, Cancellation);

        Assert.Equal(RegisterError.EmailTaken, result.Error);
    }

    [Fact]
    public async Task Register_UsernameTakenInAnotherCase_ReturnsUsernameTaken()
    {
        var service = CreateService();
        await RegisterIevaAsync(service);

        var result = await service.RegisterAsync("other@example.com", "IEVA", Password, Cancellation);

        Assert.Equal(RegisterError.UsernameTaken, result.Error);
    }

    // Otherwise a guest "Ieva" and the account "ieva" would play side by side under one name, and the guest
    // would lose their player once their token expired: the name would then belong to the account.
    [Theory]
    [InlineData("Ieva")]
    [InlineData("IEVA")]
    public async Task Register_NicknameOfAGuest_ReturnsUsernameTaken(string username)
    {
        await _sessions.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);

        var result = await CreateService().RegisterAsync(Email, username, Password, Cancellation);

        Assert.Equal(RegisterError.UsernameTaken, result.Error);
        Assert.Single(_store.Players);
    }

    [Fact]
    public async Task Register_GuestWithAnotherNickname_DoesNotBlockIt()
    {
        await _sessions.IssueAsync(new Player { Nickname = "Jonas" }, Cancellation);

        var result = await RegisterIevaAsync();

        Assert.Null(result.Error);
    }

    // The case the service's own availability check can't see: the repository throws when the
    // database's unique index rejects the second insert, and that must reach the caller as a 409.
    [Fact]
    public async Task Register_LosesTheRaceForTheEmail_Throws()
    {
        var accounts = Substitute.For<IAccountRepository>();
        accounts.AddAsync(Arg.Any<Account>(), Arg.Any<CancellationToken>()).Returns(Task.FromException(new EmailTakenException()));
        var service = new AccountService(accounts, _store, _sessions, new CredentialsPolicy(), new PasswordHasher<Account>(), new PlayerNameGate(), _time);

        await Assert.ThrowsAsync<EmailTakenException>(() => RegisterIevaAsync(service));
    }

    [Fact]
    public async Task Login_CorrectPassword_IssuesANewSession()
    {
        var service = CreateService();
        var registered = await RegisterIevaAsync(service);

        var result = await service.LoginAsync(" IEVA@example.com ", Password, Cancellation);

        Assert.Null(result.Error);
        Assert.Equal(registered.Session!.PlayerId, result.Session!.PlayerId);
        Assert.Equal("Ieva", result.Session.Username);
        Assert.NotEqual(registered.Session.Token, result.Session.Token);
    }

    // Logging in is by email only; the username is just the name others see.
    [Fact]
    public async Task Login_WithTheUsername_ReturnsInvalidCredentials()
    {
        var service = CreateService();
        await RegisterIevaAsync(service);

        var result = await service.LoginAsync("Ieva", Password, Cancellation);

        Assert.Equal(LoginError.InvalidCredentials, result.Error);
    }

    [Fact]
    public async Task Login_WrongPassword_ReturnsInvalidCredentials()
    {
        var service = CreateService();
        await RegisterIevaAsync(service);

        var result = await service.LoginAsync(Email, "not-the-password", Cancellation);

        Assert.Equal(LoginError.InvalidCredentials, result.Error);
        Assert.Null(result.Session);
    }

    // Same answer as a wrong password, so the response doesn't reveal which emails are registered.
    [Theory]
    [InlineData("nobody@example.com")]
    [InlineData(null)]
    public async Task Login_UnknownEmail_ReturnsInvalidCredentials(string? email)
    {
        var result = await CreateService().LoginAsync(email!, Password, Cancellation);

        Assert.Equal(LoginError.InvalidCredentials, result.Error);
    }

    [Fact]
    public async Task Login_HashFromOlderHasherSettings_IsUpgraded()
    {
        await RegisterIevaAsync();
        var hasher = Substitute.For<IPasswordHasher<Account>>();
        hasher.VerifyHashedPassword(Arg.Any<Account>(), Arg.Any<string>(), Password).Returns(PasswordVerificationResult.SuccessRehashNeeded);
        hasher.HashPassword(Arg.Any<Account>(), Password).Returns("upgraded-hash");

        var result = await CreateService(hasher).LoginAsync(Email, Password, Cancellation);

        Assert.Null(result.Error);
        Assert.Equal("upgraded-hash", (await _store.FindByNormalizedEmailAsync(AccountRules.NormalizeEmail(Email), Cancellation))!.PasswordHash);
    }

    [Fact]
    public async Task Get_ExistingAccount_ReturnsIt()
    {
        var service = CreateService();
        var registered = (await RegisterIevaAsync(service)).Session!;

        var account = await service.GetAsync(registered.AccountId, Cancellation);

        Assert.Equal(new AccountDto(registered.AccountId, registered.PlayerId, "Ieva", Email, _time.GetUtcNow().UtcDateTime), account);
    }

    [Fact]
    public async Task Get_UnknownAccount_ReturnsNull()
    {
        Assert.Null(await CreateService().GetAsync(404, Cancellation));
    }
}
