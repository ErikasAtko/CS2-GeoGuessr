using System.Diagnostics.Metrics;

namespace CS2_GEO.Tests.Unit.Fakes;

/// <summary>
/// Creates meters under another name than the app's. The integration tests run the real app in this same process,
/// and OpenTelemetry finds meters by name in the whole process: a unit test's meter called the same would end up in
/// the app's /metrics, and disposing it would stop the app's own metric.
/// </summary>
public sealed class TestMeterFactory : IMeterFactory
{
    private readonly List<Meter> _meters = [];

    public static string NameOf(string meterName) => $"Test.{meterName}";

    public Meter Create(MeterOptions options)
    {
        var meter = new Meter(new MeterOptions(NameOf(options.Name)) { Scope = this });
        _meters.Add(meter);
        return meter;
    }

    public void Dispose() => _meters.ForEach(meter => meter.Dispose());
}
