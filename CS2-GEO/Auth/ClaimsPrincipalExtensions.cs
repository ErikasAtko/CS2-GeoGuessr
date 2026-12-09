using System.Globalization;
using System.Security.Claims;

namespace CS2_GEO.Auth;

/// <summary>Typed access to the claims of a caller authenticated by <see cref="SessionAuthenticationHandler"/>.</summary>
public static class ClaimsPrincipalExtensions
{
    /// <summary>Only valid on an endpoint that requires authorization; throws if the caller isn't signed in.</summary>
    public static int GetPlayerId(this ClaimsPrincipal user) => GetRequiredInt(user, SessionClaimTypes.PlayerId);

    /// <summary>Only valid on an endpoint that requires authorization; throws if the caller isn't signed in.</summary>
    public static int GetSessionId(this ClaimsPrincipal user) => GetRequiredInt(user, SessionClaimTypes.SessionId);

    /// <summary>The caller's account id, or <c>null</c> for a guest.</summary>
    public static int? GetAccountId(this ClaimsPrincipal user) =>
        user.FindFirstValue(SessionClaimTypes.AccountId) is { } value ? int.Parse(value, CultureInfo.InvariantCulture) : null;

    private static int GetRequiredInt(ClaimsPrincipal user, string claimType) =>
        int.Parse(
            user.FindFirstValue(claimType) ?? throw new InvalidOperationException($"The caller has no '{claimType}' claim; is the endpoint missing RequireAuthorization()?"),
            CultureInfo.InvariantCulture);
}
