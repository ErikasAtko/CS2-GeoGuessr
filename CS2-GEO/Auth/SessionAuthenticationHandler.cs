using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using CS2_GEO.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using Microsoft.Net.Http.Headers;

namespace CS2_GEO.Auth;

/// <summary>
/// Signs the caller in from the session token on the request, so endpoints just call
/// <c>RequireAuthorization()</c> and read the player from <see cref="ClaimsPrincipal"/> instead of each
/// looking the token up themselves.
/// </summary>
public class SessionAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder,
    ISessionService sessions) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    private const string BearerScheme = "Bearer";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var token = ReadToken(Request);
        if (token is null)
            return AuthenticateResult.NoResult();

        var identity = await sessions.ResolveAsync(token, Context.RequestAborted);
        if (identity is null)
            return AuthenticateResult.Fail("Unknown or expired session token");

        var principal = new ClaimsPrincipal(new ClaimsIdentity(CreateClaims(identity), Scheme.Name));
        return AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme.Name));
    }

    // Tells the client which kind of credential a 401 wants (RFC 6750).
    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.Headers.WWWAuthenticate = BearerScheme;
        return base.HandleChallengeAsync(properties);
    }

    private static string? ReadToken(HttpRequest request)
    {
        if (AuthenticationHeaderValue.TryParse(request.Headers[HeaderNames.Authorization], out var header)
            && string.Equals(header.Scheme, BearerScheme, StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(header.Parameter))
        {
            return header.Parameter;
        }

        var guestToken = request.Headers[SessionAuthenticationDefaults.GuestTokenHeader].FirstOrDefault();
        return string.IsNullOrWhiteSpace(guestToken) ? null : guestToken;
    }

    private static List<Claim> CreateClaims(SessionIdentity identity)
    {
        List<Claim> claims =
        [
            new(SessionClaimTypes.PlayerId, identity.PlayerId.ToString(CultureInfo.InvariantCulture)),
            new(SessionClaimTypes.Nickname, identity.Nickname),
            new(SessionClaimTypes.SessionId, identity.SessionId.ToString(CultureInfo.InvariantCulture)),
        ];

        if (identity.AccountId is { } accountId)
            claims.Add(new Claim(SessionClaimTypes.AccountId, accountId.ToString(CultureInfo.InvariantCulture)));

        return claims;
    }
}
