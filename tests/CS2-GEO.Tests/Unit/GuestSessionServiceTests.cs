using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Tests.Unit;

public class GuestSessionServiceTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryPlayerStore _store = new();
    private readonly GuestSessionService _service;

    public GuestSessionServiceTests()
    {
        var time = new ManualTimeProvider();
        var sessions = new SessionService(_store, new SessionTokenService(), Options.Create(new PlayerSessionOptions()), time);
        _service = new GuestSessionService(_store, _store, sessions, new PlayerNameGate(), time);
    }

    [Fact]
    public async Task Create_NicknameWithSurroundingSpaces_IsTrimmed()
    {
        var result = await _service.CreateAsync("  Ieva  ", Cancellation);

        Assert.Equal("Ieva", result.Session!.Nickname);
    }

    // null: a request body without a nickname still binds, because System.Text.Json doesn't
    // enforce non-nullable reference types.
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("abcdefghijklmnopqrstuvwxyz0123456")] // 33 characters
    public async Task Create_InvalidNickname_ReturnsInvalidNickname(string? nickname)
    {
        var result = await _service.CreateAsync(nickname!, Cancellation);

        Assert.Equal(CreateGuestSessionError.InvalidNickname, result.Error);
        Assert.Null(result.Session);
    }

    [Fact]
    public async Task Create_NicknameOfExactly32Characters_IsAccepted()
    {
        var result = await _service.CreateAsync(new string('a', 32), Cancellation);

        Assert.Null(result.Error);
    }

    // The token is the only thing that proves who a guest is, so it has to be long and random.
    [Fact]
    public async Task Create_TwoGuests_GetDifferent256BitTokens()
    {
        var first = await _service.CreateAsync("Ieva", Cancellation);
        var second = await _service.CreateAsync("Tomas", Cancellation);

        Assert.NotEqual(first.Session!.Token, second.Session!.Token);
        Assert.Matches("^[0-9A-F]{64}$", first.Session.Token);
    }

    [Fact]
    public async Task Create_SameNicknameDifferentCase_ReconnectsToTheSameGuest()
    {
        var first = await _service.CreateAsync("Ieva", Cancellation);

        var second = await _service.CreateAsync("IEVA", Cancellation);

        Assert.Equal(first.Session!.PlayerId, second.Session!.PlayerId);
        Assert.Equal("Ieva", second.Session.Nickname);
    }

    // A guest must not be able to take a registered player's name, in any case, and pass for them.
    [Theory]
    [InlineData("Ieva")]
    [InlineData("ieva")]
    public async Task Create_NicknameOfARegisteredAccount_ReturnsNicknameTaken(string nickname)
    {
        await _store.AddAsync(
            new Account { Username = "Ieva", NormalizedUsername = AccountRules.NormalizeUsername("Ieva"), Player = new Player { Nickname = "Ieva" } },
            Cancellation);

        var result = await _service.CreateAsync(nickname, Cancellation);

        Assert.Equal(CreateGuestSessionError.NicknameTaken, result.Error);
        Assert.Empty(_store.Sessions);
    }
}
