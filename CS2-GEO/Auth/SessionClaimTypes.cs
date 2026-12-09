using System.Security.Claims;

namespace CS2_GEO.Auth;

/// <summary>The claims <see cref="SessionAuthenticationHandler"/> puts on the caller's <see cref="ClaimsPrincipal"/>.</summary>
public static class SessionClaimTypes
{
    public const string PlayerId = ClaimTypes.NameIdentifier;
    public const string Nickname = ClaimTypes.Name;
    public const string SessionId = "session_id";

    /// <summary>Only present for registered players.</summary>
    public const string AccountId = "account_id";
}
