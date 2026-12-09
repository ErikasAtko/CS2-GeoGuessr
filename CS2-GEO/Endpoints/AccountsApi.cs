using System.Security.Claims;
using CS2_GEO.Auth;
using CS2_GEO.Dtos;
using CS2_GEO.Services;

namespace CS2_GEO.Endpoints;

/// <summary>
/// Registration and sign-in. There is no password-reset endpoint on purpose: developers reset passwords by hand
/// (see <see cref="IPasswordResetService"/>).
/// </summary>
public static class AccountsApi
{
    public static void MapAccountsApi(this WebApplication app)
    {
        var group = app.MapGroup("/api/accounts");

        // POST /api/accounts/register - creates an account (with a new player) and signs it in
        group.MapPost("/register", async (RegisterRequestDto request, IAccountService accounts, CancellationToken cancellationToken) =>
        {
            var result = await accounts.RegisterAsync(request.Email, request.Username, request.Password, cancellationToken);
            return result.Error switch
            {
                RegisterError.InvalidEmail => Results.BadRequest("Email address is not valid"),
                RegisterError.InvalidUsername => Results.BadRequest(
                    $"Username must be {AccountRules.UsernameMinLength}-{AccountRules.UsernameMaxLength} characters: letters, digits, '_', '.' or '-'"),
                RegisterError.InvalidPassword => Results.BadRequest(
                    $"Password must be {AccountRules.PasswordMinLength}-{AccountRules.PasswordMaxLength} characters"),
                RegisterError.EmailTaken => Results.Conflict("Email is already registered"),
                RegisterError.UsernameTaken => Results.Conflict("Username is already taken"),
                _ => Results.Created("/api/accounts/me", result.Session),
            };
        }).RequireRateLimiting(AuthRateLimitOptions.PolicyName);

        // POST /api/accounts/login - signs in with email and password, returning a new session token
        group.MapPost("/login", async (LoginRequestDto request, IAccountService accounts, CancellationToken cancellationToken) =>
        {
            var result = await accounts.LoginAsync(request.Email, request.Password, cancellationToken);
            return result.Error switch
            {
                LoginError.InvalidCredentials => Results.Problem(statusCode: StatusCodes.Status401Unauthorized, detail: "Invalid email or password"),
                _ => Results.Ok(result.Session),
            };
        }).RequireRateLimiting(AuthRateLimitOptions.PolicyName);

        // POST /api/accounts/logout - ends the session whose token the request carries; other devices stay signed in
        group.MapPost("/logout", async (ClaimsPrincipal user, ISessionService sessions, CancellationToken cancellationToken) =>
        {
            await sessions.RevokeAsync(user.GetSessionId(), cancellationToken);
            return Results.NoContent();
        }).RequireAuthorization();

        // GET /api/accounts/me - the signed-in account; 403 for a guest
        group.MapGet("/me", async (ClaimsPrincipal user, IAccountService accounts, CancellationToken cancellationToken) =>
        {
            var account = await accounts.GetAsync(user.GetAccountId()!.Value, cancellationToken);
            return account is null ? Results.NotFound() : Results.Ok(account);
        }).RequireAuthorization(AuthorizationPolicies.RegisteredAccount);
    }
}
