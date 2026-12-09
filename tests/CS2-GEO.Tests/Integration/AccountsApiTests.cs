using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CS2_GEO.Dtos;
using CS2_GEO.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CS2_GEO.Tests.Integration;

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

    // There is no reset endpoint: a developer resets the password with the reset-password command, which
    // calls this service. Afterwards the old password and every old token stop working.
    [Fact]
    public async Task PasswordReset_ByADeveloper_ReplacesThePasswordAndSignsOutEverywhere()
    {
        var username = UniqueUsername();
        var oldSession = await RegisterSessionAsync(username);
        const string newPassword = "a-new-password-1";

        using (var scope = factory.Services.CreateScope())
        {
            var reset = scope.ServiceProvider.GetRequiredService<IPasswordResetService>();
            Assert.Equal(PasswordResetResult.Reset, await reset.ResetAsync(EmailOf(username), newPassword, Cancellation));
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await GetMeAsync(oldSession.Token)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(EmailOf(username), Password)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(EmailOf(username), newPassword)).StatusCode);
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

    // Before accounts, typing any name reclaimed that player; a registered name now needs its password.
    [Fact]
    public async Task GuestSession_WithARegisteredUsername_Returns409()
    {
        var username = UniqueUsername();
        await RegisterSessionAsync(username);

        var response = await factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname = username.ToLowerInvariant() }, Cancellation);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // Its own app instance with a low limit: the shared one raises the limit so the suite can register freely.
    [Fact]
    public async Task Login_MoreAttemptsThanTheLimit_Returns429()
    {
        await using var limited = factory.WithWebHostBuilder(builder => builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?> { ["RateLimiting:Auth:PermitLimit"] = "2" })));
        var http = limited.CreateClient();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++)
            statuses.Add((await http.PostAsJsonAsync("/api/accounts/login", new { email = "nobody@example.com", password = Password }, Cancellation)).StatusCode);

        Assert.Equal([HttpStatusCode.Unauthorized, HttpStatusCode.Unauthorized, HttpStatusCode.TooManyRequests], statuses);
    }

    private static void AssertExactlyOneCreated(HttpResponseMessage[] responses)
    {
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(responses.Length - 1, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
    }

    private Task<HttpResponseMessage> RegisterAsync(string email, string username) =>
        factory.CreateClient().PostAsJsonAsync("/api/accounts/register", new { email, username, password = Password }, Cancellation);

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
