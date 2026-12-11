namespace CS2_GEO.Services;

/// <summary>
/// What <see cref="LobbyGate"/> and <see cref="PlayerNameGate"/> hand back: disposing it releases the lock once.
/// A second Dispose does nothing, so a stale release can't free the lock someone else is now holding.
/// </summary>
internal sealed class SemaphoreReleaser(SemaphoreSlim semaphore) : IDisposable
{
    private int _released;

    public void Dispose()
    {
        if (Interlocked.Exchange(ref _released, 1) == 0)
            semaphore.Release();
    }
}
