using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Tests.Unit;

// The reset checked the way the player meets it: by logging in through the real AccountService
// afterwards, against the same in-memory store.
public class PasswordResetServiceTests
{
    private const string Email = "ieva@example.com";
    private const string OldPassword = "hunter2-hunter2";
    private const string NewPassword = "correct horse battery staple";

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryPlayerStore _store = new();
    private readonly ManualTimeProvider _time = new();
    private readonly SessionService _sessions;
    private readonly AccountService _accounts;
    private readonly PasswordResetService _reset;

    public PasswordResetServiceTests()
    {
        _sessions = new SessionService(_store, new SessionTokenService(), Options.Create(new PlayerSessionOptions()), _time);
        var hasher = new PasswordHasher<Account>();
        _accounts = new AccountService(_store, _store, _sessions, new CredentialsPolicy(), hasher, new PlayerNameGate(), _time);
        _reset = new PasswordResetService(_store, _sessions, new CredentialsPolicy(), hasher);
    }

    [Fact]
    public async Task Reset_KnownEmail_OnlyTheNewPasswordWorks()
    {
        await _accounts.RegisterAsync(Email, "Ieva", OldPassword, Cancellation);

        var result = await _reset.ResetAsync("IEVA@example.com", NewPassword, Cancellation);

        Assert.Equal(PasswordResetResult.Reset, result);
        Assert.Equal(LoginError.InvalidCredentials, (await _accounts.LoginAsync(Email, OldPassword, Cancellation)).Error);
        Assert.Null((await _accounts.LoginAsync(Email, NewPassword, Cancellation)).Error);
    }

    // Someone who knew the old password may be signed in somewhere; the reset must end that.
    [Fact]
    public async Task Reset_SignsOutEveryExistingSession()
    {
        var registered = (await _accounts.RegisterAsync(Email, "Ieva", OldPassword, Cancellation)).Session!;
        var loggedIn = (await _accounts.LoginAsync(Email, OldPassword, Cancellation)).Session!;

        await _reset.ResetAsync(Email, NewPassword, Cancellation);

        Assert.Null(await _sessions.ResolveAsync(registered.Token, Cancellation));
        Assert.Null(await _sessions.ResolveAsync(loggedIn.Token, Cancellation));
    }

    [Fact]
    public async Task Reset_OtherPlayersSessions_AreKept()
    {
        await _accounts.RegisterAsync(Email, "Ieva", OldPassword, Cancellation);
        var other = (await _accounts.RegisterAsync("jonas@example.com", "Jonas", OldPassword, Cancellation)).Session!;

        await _reset.ResetAsync(Email, NewPassword, Cancellation);

        Assert.NotNull(await _sessions.ResolveAsync(other.Token, Cancellation));
    }

    [Fact]
    public async Task Reset_UnknownEmail_ReturnsAccountNotFound()
    {
        Assert.Equal(PasswordResetResult.AccountNotFound, await _reset.ResetAsync("nobody@example.com", NewPassword, Cancellation));
    }

    [Fact]
    public async Task Reset_PasswordBreakingTheRules_ChangesNothing()
    {
        await _accounts.RegisterAsync(Email, "Ieva", OldPassword, Cancellation);

        var result = await _reset.ResetAsync(Email, "short", Cancellation);

        Assert.Equal(PasswordResetResult.InvalidPassword, result);
        Assert.Null((await _accounts.LoginAsync(Email, OldPassword, Cancellation)).Error);
    }
}
