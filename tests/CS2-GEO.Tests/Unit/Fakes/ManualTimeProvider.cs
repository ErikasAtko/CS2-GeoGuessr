namespace CS2_GEO.Tests.Unit.Fakes;

/// <summary>Fake clock: stands still until a test moves it, so expiry can be tested without waiting.</summary>
public class ManualTimeProvider : TimeProvider
{
    private DateTimeOffset _now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    public override DateTimeOffset GetUtcNow() => _now;

    public void Advance(TimeSpan by) => _now += by;
}
