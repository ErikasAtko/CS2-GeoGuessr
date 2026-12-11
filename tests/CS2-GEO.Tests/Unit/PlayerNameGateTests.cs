using CS2_GEO.Services;

namespace CS2_GEO.Tests.Unit;

// PlayerNameGate is the lock guest sign-ins and registrations take around "is this name free?" and saving it.
// These tests pin down what the services rely on: one holder per name at a time, whatever its case, and a
// cancelled wait that doesn't leave the name stuck. The once-only release is shared with LobbyGate and
// tested there.
public class PlayerNameGateTests
{
    private static readonly TimeSpan _timeout = TimeSpan.FromSeconds(5);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly PlayerNameGate _gate = new();

    // "Bob" and "bob" are one player name (the unique username index and guest lookup both ignore case),
    // so they have to wait for each other too.
    [Theory]
    [InlineData("Bob")]
    [InlineData("BOB")]
    public async Task Acquire_SameNameInAnyCase_SecondCallerWaitsUntilTheFirstReleases(string sameName)
    {
        var first = await _gate.AcquireAsync("bob", Cancellation);

        var second = _gate.AcquireAsync(sameName, Cancellation);
        Assert.False(second.IsCompleted);

        first.Dispose();
        (await second.WaitAsync(_timeout, Cancellation)).Dispose();
    }

    // A player who gives up on signing in must not end up holding the lock: nobody could ever use that
    // name again.
    [Fact]
    public async Task Acquire_CancelledWhileWaiting_ThrowsAndTheNextCallerStillGetsTheLock()
    {
        var holder = await _gate.AcquireAsync("bob", Cancellation);
        using var request = new CancellationTokenSource();
        var cancelled = _gate.AcquireAsync("bob", request.Token);
        var next = _gate.AcquireAsync("bob", Cancellation);

        await request.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => cancelled);

        holder.Dispose();
        (await next.WaitAsync(_timeout, Cancellation)).Dispose();
    }

    // Names share a fixed set of locks, so two names can land on the same one; but across many names most
    // must not wait for each other, or every sign-in would queue behind every other.
    [Fact]
    public async Task Acquire_DifferentNames_MostlyDoNotWaitForEachOther()
    {
        var held = await _gate.AcquireAsync("bob", Cancellation);

        var waiting = new List<Task<IDisposable>>();
        for (var i = 0; i < 100; i++)
        {
            var other = _gate.AcquireAsync($"player{i}", Cancellation);
            if (other.IsCompleted)
                (await other).Dispose();
            else
                waiting.Add(other);
        }

        Assert.InRange(waiting.Count, 0, 10);
        held.Dispose();
        foreach (var other in waiting)
            (await other.WaitAsync(_timeout, Cancellation)).Dispose();
    }
}
