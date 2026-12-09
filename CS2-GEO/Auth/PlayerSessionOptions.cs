namespace CS2_GEO.Auth;

/// <summary>Bound from the "Sessions" configuration section.</summary>
public class PlayerSessionOptions
{
    public const string SectionName = "Sessions";

    /// <summary>How long a session token stays valid after it was issued, for guests and accounts alike.</summary>
    public TimeSpan Lifetime { get; set; } = TimeSpan.FromDays(30);
}
