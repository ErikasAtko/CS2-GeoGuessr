namespace CS2_GEO.Services;

/// <summary>
/// One lock per lobby, held while anything changes that lobby's state. Every implementation has to keep two
/// promises, or callers can't rely on it (Liskov): only one holder per lobby at a time, and a cancelled wait
/// never takes the lock.
/// </summary>
public interface ILobbyGate
{
    /// <summary>
    /// Waits for the lobby's lock; dispose the result to release it. A cancelled wait throws
    /// <see cref="OperationCanceledException"/> without taking the lock, so there is nothing to release.
    /// </summary>
    Task<IDisposable> AcquireAsync(int lobbyId, CancellationToken cancellationToken);

    /// <summary>
    /// Drops a finished lobby's lock. Safe to call while holding it: anyone already waiting still gets their turn
    /// and then sees the lobby's finished status.
    /// </summary>
    void Forget(int lobbyId);
}
