using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using CS2_GEO.Cli;
using CS2_GEO.Dtos;

namespace CS2_GEO.Tests.Integration;

// The developer command against the real services and database, the way `dotnet run -- reset-password`
// runs it; only the keyboard is replaced. Each test checks the result over HTTP, as the player would see it.
public class ResetPasswordCommandTests(Cs2GeoApiFactory factory)
{
    private const string OldPassword = "hunter2-hunter2";
    private const string NewPassword = "a-new-password-1";

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly StringWriter _output = new();
    private readonly StringWriter _error = new();

    private static string UniqueEmail() => $"u{Guid.NewGuid():N}"[..24] + "@example.com";

    private Task<int> RunAsync(string? typedPassword, params string[] arguments) =>
        ResetPasswordCommand.RunAsync(factory.Services, arguments, () => typedPassword, _output, _error);

    [Fact]
    public async Task Run_KnownEmail_OnlyTheNewPasswordLogsIn()
    {
        var email = UniqueEmail();
        await RegisterAsync(email);

        var exitCode = await RunAsync(NewPassword, email);

        Assert.Equal(ResetPasswordCommand.Success, exitCode);
        Assert.Contains(email, _output.ToString());
        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(email, OldPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(email, NewPassword)).StatusCode);
    }

    // Whoever knew the old password may still be signed in; the reset ends that.
    [Fact]
    public async Task Run_KnownEmail_OldTokensStopWorking()
    {
        var email = UniqueEmail();
        var session = await RegisterAsync(email);

        await RunAsync(NewPassword, email);

        Assert.Equal(HttpStatusCode.Unauthorized, (await GetMeAsync(session.Token)).StatusCode);
    }

    // Emails are matched ignoring case, the same as at login.
    [Fact]
    public async Task Run_EmailInAnotherCase_FindsTheAccount()
    {
        var email = UniqueEmail();
        await RegisterAsync(email);

        Assert.Equal(ResetPasswordCommand.Success, await RunAsync(NewPassword, email.ToUpperInvariant()));
    }

    [Fact]
    public async Task Run_UnknownEmail_FailsAndSaysSo()
    {
        var email = UniqueEmail();

        var exitCode = await RunAsync(NewPassword, email);

        Assert.Equal(ResetPasswordCommand.Failure, exitCode);
        Assert.Contains($"No account is registered with {email}", _error.ToString());
    }

    // null is what the console reader returns when the two typed copies differ.
    [Fact]
    public async Task Run_TypedPasswordsDiffer_ChangesNothing()
    {
        var email = UniqueEmail();
        await RegisterAsync(email);

        var exitCode = await RunAsync(typedPassword: null, email);

        Assert.Equal(ResetPasswordCommand.Failure, exitCode);
        Assert.Contains("don't match", _error.ToString());
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(email, OldPassword)).StatusCode);
    }

    // A developer can't set a weaker password than a player could choose.
    [Fact]
    public async Task Run_PasswordBreakingTheRules_ChangesNothing()
    {
        var email = UniqueEmail();
        await RegisterAsync(email);

        var exitCode = await RunAsync("short", email);

        Assert.Equal(ResetPasswordCommand.Failure, exitCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(email, OldPassword)).StatusCode);
    }

    // The password must never be an argument (it would stay in the shell history), so neither a missing
    // email nor an extra argument is accepted; nothing is asked or read in either case.
    [Theory]
    [InlineData]
    [InlineData("someone@example.com", NewPassword)]
    public async Task Run_WrongArguments_PrintsUsageWithoutReadingAPassword(params string[] arguments)
    {
        var asked = false;

        var exitCode = await ResetPasswordCommand.RunAsync(factory.Services, arguments, () =>
        {
            asked = true;
            return NewPassword;
        }, _output, _error);

        Assert.Equal(ResetPasswordCommand.UsageError, exitCode);
        Assert.False(asked);
        Assert.Contains($"Usage: dotnet run -- {ResetPasswordCommand.Name} <email>", _error.ToString());
    }

    private async Task<AuthSessionDto> RegisterAsync(string email)
    {
        var username = email[..email.IndexOf('@')];
        var response = await factory.CreateClient().PostAsJsonAsync("/api/accounts/register", new { email, username, password = OldPassword }, Cancellation);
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
