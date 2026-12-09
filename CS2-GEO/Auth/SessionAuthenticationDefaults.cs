namespace CS2_GEO.Auth;

public static class SessionAuthenticationDefaults
{
    public const string AuthenticationScheme = "Session";

    /// <summary>
    /// The header guests have sent their token in since before accounts existed. Still accepted, so the
    /// current frontend keeps working; new clients should send <c>Authorization: Bearer</c> instead.
    /// </summary>
    public const string GuestTokenHeader = "X-Guest-Token";
}
