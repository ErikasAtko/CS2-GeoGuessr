namespace CS2_GEO.Hosting;

/// <summary>Bound from the "TrustedProxy" configuration section.</summary>
public class TrustedProxyOptions
{
    public const string SectionName = "TrustedProxy";

    /// <summary>
    /// The networks (like <c>172.30.55.0/24</c>) the reverse proxy in front of the app connects from. Only requests
    /// from these are believed when they say who the real client is (X-Forwarded-For) and whether it used https
    /// (X-Forwarded-Proto). Empty when nothing is in front of the app, as on a developer's machine: then those
    /// headers are ignored, since any client could send them.
    /// </summary>
    public List<string> Networks { get; set; } = [];
}
