using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Tests.Unit;

// SessionService with the in-memory store and a fake clock, so a 30-day expiry is tested by moving
// the clock instead of waiting. The token service is the real one: the hashing is part of what's checked.
public class SessionServiceTests
{
    private static readonly TimeSpan _lifetime = TimeSpan.FromDays(30);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryPlayerStore _store = new();
    private readonly ManualTimeProvider _time = new();
    private readonly SessionService _service;

    public SessionServiceTests() =>
        _service = new SessionService(_store, new SessionTokenService(), Options.Create(new PlayerSessionOptions { Lifetime = _lifetime }), _time);

    [Fact]
    public async Task Issue_NewPlayer_SavesThePlayerWithTheSession()
    {
        var player = new Player { Nickname = "Ieva" };

        await _service.IssueAsync(player, Cancellation);

        Assert.NotEqual(0, player.Id);
        Assert.Same(player, Assert.Single(_store.Players));
    }

    [Fact]
    public async Task Issue_ExpiresAfterTheConfiguredLifetime()
    {
        var issued = await _service.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);

        Assert.Equal(_time.GetUtcNow().UtcDateTime + _lifetime, issued.ExpiresAt);
    }

    // A database leak must not hand out working tokens.
    [Fact]
    public async Task Issue_StoresOnlyTheTokenHash()
    {
        var issued = await _service.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);

        var stored = Assert.Single(_store.Sessions);
        Assert.NotEqual(issued.Token, stored.TokenHash);
        Assert.Equal(new SessionTokenService().Hash(issued.Token), stored.TokenHash);
    }

    [Fact]
    public async Task Resolve_IssuedToken_ReturnsThePlayer()
    {
        var player = new Player { Nickname = "Ieva" };
        var issued = await _service.IssueAsync(player, Cancellation);

        var identity = await _service.ResolveAsync(issued.Token, Cancellation);

        Assert.NotNull(identity);
        Assert.Equal(player.Id, identity.PlayerId);
        Assert.Equal("Ieva", identity.Nickname);
        Assert.Null(identity.AccountId);
    }

    [Fact]
    public async Task Resolve_PlayerWithAccount_ReturnsTheAccountId()
    {
        var account = new Account { Username = "Ieva", NormalizedUsername = "IEVA", Player = new Player { Nickname = "Ieva" } };
        await _store.AddAsync(account, Cancellation);
        var issued = await _service.IssueAsync(account.Player, Cancellation);

        var identity = await _service.ResolveAsync(issued.Token, Cancellation);

        Assert.Equal(account.Id, identity!.AccountId);
    }

    [Fact]
    public async Task Resolve_UnknownToken_ReturnsNull()
    {
        Assert.Null(await _service.ResolveAsync("not-a-real-token", Cancellation));
    }

    [Fact]
    public async Task Resolve_JustBeforeExpiry_StillValid()
    {
        var issued = await _service.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);
        _time.Advance(_lifetime - TimeSpan.FromSeconds(1));

        Assert.NotNull(await _service.ResolveAsync(issued.Token, Cancellation));
    }

    [Fact]
    public async Task Resolve_ExpiredToken_ReturnsNullAndDeletesTheSession()
    {
        var issued = await _service.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);
        _time.Advance(_lifetime);

        Assert.Null(await _service.ResolveAsync(issued.Token, Cancellation));
        Assert.Empty(_store.Sessions);
    }

    [Fact]
    public async Task Revoke_TokenNoLongerResolves()
    {
        var issued = await _service.IssueAsync(new Player { Nickname = "Ieva" }, Cancellation);
        var identity = await _service.ResolveAsync(issued.Token, Cancellation);

        await _service.RevokeAsync(identity!.SessionId, Cancellation);

        Assert.Null(await _service.ResolveAsync(issued.Token, Cancellation));
    }

    // Logging out on one device must not log the player out everywhere.
    [Fact]
    public async Task Revoke_OtherSessionsOfTheSamePlayerStayValid()
    {
        var player = new Player { Nickname = "Ieva" };
        var phone = await _service.IssueAsync(player, Cancellation);
        var laptop = await _service.IssueAsync(player, Cancellation);

        await _service.RevokeAsync((await _service.ResolveAsync(phone.Token, Cancellation))!.SessionId, Cancellation);

        Assert.NotNull(await _service.ResolveAsync(laptop.Token, Cancellation));
    }
}
