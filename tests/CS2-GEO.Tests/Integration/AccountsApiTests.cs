using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CS2_GEO.Auth;
using CS2_GEO.Dtos;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Tests.Integration;

// Registering, logging in and out, and what a session token can reach, through the real API and
// PostgreSQL. The unique indexes, the status codes and the rate limit only exist here, not in the
// unit tests. Password resets are in ResetPasswordCommandTests.
public class AccountsApiTests(Cs2GeoApiFactory factory)
{
    private const string Password = "hunter2-hunter2";

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    // The whole suite shares one database (Cs2GeoApiFactory), so every test registers its own email and name.
    private static string UniqueUsername() => $"u{Guid.NewGuid():N}"[..24];

    private static string EmailOf(string username) => $"{username}@example.com";

    [Fact]
    public async Task Register_ValidCredentials_Returns201WithAWorkingToken()
    {
        var username = UniqueUsername();

        var response = await RegisterAsync(EmailOf(username), username);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var session = (await response.Content.ReadFromJsonAsync<AuthSessionDto>(Cancellation))!;
        Assert.Equal(username, session.Username);
        Assert.Equal(EmailOf(username), session.Email);

        var me = await GetMeAsync(session.Token);
        me.EnsureSuccessStatusCode();
        var account = (await me.Content.ReadFromJsonAsync<AccountDto>(Cancellation))!;
        Assert.Equal(session.AccountId, account.Id);
        Assert.Equal(session.PlayerId, account.PlayerId);
        Assert.Equal(EmailOf(username), account.Email);
    }

    [Fact]
    public async Task Register_EmailTakenInAnotherCase_Returns409()
    {
        var username = UniqueUsername();
        (await RegisterAsync(EmailOf(username), username)).EnsureSuccessStatusCode();

        var response = await RegisterAsync(EmailOf(username).ToUpperInvariant(), UniqueUsername());

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Register_UsernameTakenInAnotherCase_Returns409()
    {
        var username = UniqueUsername();
        (await RegisterAsync(EmailOf(username), username)).EnsureSuccessStatusCode();

        var response = await RegisterAsync(EmailOf(UniqueUsername()), username.ToUpperInvariant());

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // The service's "is it free?" checks can't stop registrations that all pass them at once; the unique
    // indexes do, and the losers get a 409 instead of a 500. One test per index, since the repository
    // tells them apart by the index name.
    [Fact]
    public async Task Register_FiveAtOnceWithTheSameEmail_ExactlyOneSucceeds()
    {
        var email = EmailOf(UniqueUsername());

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => RegisterAsync(email, UniqueUsername())));

        AssertExactlyOneCreated(responses);
    }

    [Fact]
    public async Task Register_FiveAtOnceWithTheSameUsername_ExactlyOneSucceeds()
    {
        var username = UniqueUsername();

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => RegisterAsync(EmailOf(UniqueUsername()), username)));

        AssertExactlyOneCreated(responses);
    }

    [Theory]
    [InlineData("not-an-email", "valid_name", Password)]
    [InlineData("valid@example.com", "ab", Password)]
    [InlineData("valid@example.com", "has spaces", Password)]
    [InlineData("valid@example.com", "valid_name", "short")]
    public async Task Register_InvalidCredentials_Returns400(string email, string username, string password)
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/accounts/register", new { email, username, password }, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Login_CorrectEmailAndPassword_ReturnsANewWorkingToken()
    {
        var username = UniqueUsername();
        var registered = await RegisterSessionAsync(username);

        var response = await LoginAsync(EmailOf(username).ToUpperInvariant(), Password);

        response.EnsureSuccessStatusCode();
        var session = (await response.Content.ReadFromJsonAsync<AuthSessionDto>(Cancellation))!;
        Assert.Equal(registered.PlayerId, session.PlayerId);
        Assert.NotEqual(registered.Token, session.Token);
        (await GetMeAsync(session.Token)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Login_WithTheUsernameInsteadOfTheEmail_Returns401()
    {
        var username = UniqueUsername();
        await RegisterSessionAsync(username);

        var response = await LoginAsync(username, Password);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_WrongPassword_Returns401()
    {
        var username = UniqueUsername();
        await RegisterSessionAsync(username);

        var response = await LoginAsync(EmailOf(username), "not-the-password");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_UnknownEmail_Returns401()
    {
        var response = await LoginAsync(EmailOf(UniqueUsername()), Password);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutToken_Returns401AskingForABearerToken()
    {
        var response = await factory.CreateClient().GetAsync("/api/accounts/me", Cancellation);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("Bearer", Assert.Single(response.Headers.WwwAuthenticate).Scheme);
    }

    [Fact]
    public async Task Me_UnknownToken_Returns401()
    {
        var response = await GetMeAsync("not-a-real-token");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    // A guest is signed in, just not registered: the token is valid, the endpoint isn't theirs.
    [Fact]
    public async Task Me_AsGuest_Returns403()
    {
        await using var guest = await TestPlayer.CreateAsync(factory);

        var response = await GetMeAsync(guest.Token);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Logout_TheTokenStopsWorking_OtherSessionsDoNot()
    {
        var username = UniqueUsername();
        var first = await RegisterSessionAsync(username);
        var second = (await (await LoginAsync(EmailOf(username), Password)).Content.ReadFromJsonAsync<AuthSessionDto>(Cancellation))!;

        using var logout = new HttpRequestMessage(HttpMethod.Post, "/api/accounts/logout");
        logout.Headers.Authorization = new AuthenticationHeaderValue("Bearer", first.Token);
        var response = await factory.CreateClient().SendAsync(logout, Cancellation);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await GetMeAsync(first.Token)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await GetMeAsync(second.Token)).StatusCode);
    }

    // Accounts play multiplayer with the same token kind as guests; the lobby sees the account's player.
    [Fact]
    public async Task AccountToken_CanHostALobby()
    {
        var session = await RegisterSessionAsync(UniqueUsername());
        var http = factory.CreateClient();
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session.Token);

        var response = await http.PostAsJsonAsync("/api/lobbies", new { roundCount = 3 }, Cancellation);

        response.EnsureSuccessStatusCode();
        var lobby = (await response.Content.ReadFromJsonAsync<LobbyDto>(Cancellation))!;
        var host = Assert.Single(lobby.Members);
        Assert.Equal(session.PlayerId, host.PlayerId);
        Assert.Equal(session.Username, host.Nickname);
    }

    // Before accounts, typing any name reclaimed that player; a registered name now needs the account's login.
    [Fact]
    public async Task GuestSession_WithARegisteredUsername_Returns409()
    {
        var username = UniqueUsername();
        await RegisterSessionAsync(username);

        var response = await factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname = username.ToLowerInvariant() }, Cancellation);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // The other direction: a guest already playing under a name keeps it, so registering that name is refused
    // too. Uses the raw client, not TestPlayer.CreateAsync, which would add a suffix to the nickname.
    [Fact]
    public async Task Register_NicknameOfAGuest_Returns409()
    {
        var nickname = UniqueUsername();
        (await factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname }, Cancellation)).EnsureSuccessStatusCode();

        var response = await RegisterAsync(EmailOf(nickname), nickname.ToUpperInvariant());

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // Both checks above happen before anything is saved, and no index covers guest nicknames, so only
    // PlayerNameGate stops a guest and a registration that arrive together from both getting the name.
    // Several names at once, so the requests really overlap.
    [Fact]
    public async Task RegisterAndGuestSignIn_AtOnceWithTheSameName_ExactlyOneGetsIt()
    {
        var names = Enumerable.Range(0, 5).Select(_ => UniqueUsername()).ToArray();

        var pairs = await Task.WhenAll(names.Select(async name =>
            await Task.WhenAll(RegisterAsync(EmailOf(name), name), CreateGuestAsync(name))));

        Assert.All(pairs, pair =>
        {
            var (registered, guest) = (pair[0].StatusCode, pair[1].StatusCode);
            Assert.True(
                (registered, guest) is (HttpStatusCode.Created, HttpStatusCode.Conflict) or (HttpStatusCode.Conflict, HttpStatusCode.OK),
                $"register {registered}, guest {guest}");
        });
    }

    // Guests with the same name share one player (GuestSessionService), so five arriving together must not
    // create five players with that name.
    [Fact]
    public async Task GuestSignIn_FiveAtOnceWithTheSameName_AllGetOnePlayer()
    {
        var nickname = UniqueUsername();

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => CreateGuestAsync(nickname)));

        var sessions = await Task.WhenAll(responses.Select(r =>
        {
            r.EnsureSuccessStatusCode();
            return r.Content.ReadFromJsonAsync<GuestSessionDto>(Cancellation);
        }));
        Assert.Single(sessions.Select(s => s!.PlayerId).Distinct());
    }

    // One machine trying passwords: every attempt comes from the same address (see TestClientAddresses),
    // against the real limit. Not a second app instance with a lower limit: disposing one took the shared
    // CS2Geo meter down with it, and the metrics tests running after it found no game metrics at all.
    [Fact]
    public async Task Login_MoreAttemptsThanTheLimit_Returns429ForThatAddressOnly()
    {
        var limit = factory.Services.GetRequiredService<IOptions<AuthRateLimitOptions>>().Value.PermitLimit;
        var address = TestClientAddresses.Next().ToString();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i <= limit; i++)
            statuses.Add((await LoginFromAsync(address)).StatusCode);

        Assert.All(statuses[..limit], status => Assert.Equal(HttpStatusCode.Unauthorized, status));
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[limit]);
        // Another machine isn't held back by this one.
        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginFromAsync(TestClientAddresses.Next().ToString())).StatusCode);
    }

    private Task<HttpResponseMessage> LoginFromAsync(string address)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/accounts/login")
        {
            Content = JsonContent.Create(new { email = "nobody@example.com", password = Password }),
        };
        request.Headers.Add(TestClientAddresses.Header, address);
        return factory.CreateClient().SendAsync(request, Cancellation);
    }

    private static void AssertExactlyOneCreated(HttpResponseMessage[] responses)
    {
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(responses.Length - 1, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    private Task<HttpResponseMessage> RegisterAsync(string email, string username) =>
        factory.CreateClient().PostAsJsonAsync("/api/accounts/register", new { email, username, password = Password }, Cancellation);

    private Task<HttpResponseMessage> CreateGuestAsync(string nickname) =>
        factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname }, Cancellation);

    private async Task<AuthSessionDto> RegisterSessionAsync(string username)
    {
        var response = await RegisterAsync(EmailOf(username), username);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthSessionDto>(Cancellation))!;
    }

    private Task<HttpResponseMessage> LoginAsync(string email, string password) =>
        factory.CreateClient().PostAsJsonAsync("/api/accounts/login", new { email, password }, Cancellation);

    private Task<HttpResponseMessage> GetMeAsync(string token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/accounts/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return factory.CreateClient().SendAsync(request, Cancellation);
    }
}
