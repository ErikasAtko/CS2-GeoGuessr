namespace CS2_GEO.Observability;

/// <summary>What the latest readiness check found, for code that should not bother a database that is down.</summary>
public interface IReadiness
{
    /// <summary>Whether the latest check failed. <c>false</c> before the first one: nothing is known to be wrong yet.</summary>
    bool IsKnownUnready { get; }
}
