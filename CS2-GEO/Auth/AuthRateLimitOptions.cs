namespace CS2_GEO.Auth;

/// <summary>
/// Bound from the "RateLimiting:Auth" configuration section: how many register/login attempts one IP
/// address may make per window, which caps how fast anyone can try passwords.
/// </summary>
public class AuthRateLimitOptions
{
    public const string SectionName = "RateLimiting:Auth";
    public const string PolicyName = "auth";

    public int PermitLimit { get; set; } = 10;
    public TimeSpan Window { get; set; } = TimeSpan.FromMinutes(1);
}
