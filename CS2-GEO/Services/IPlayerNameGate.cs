namespace CS2_GEO.Services;

/// <summary>
/// One lock per player name, ignoring case, held while a guest sign-in or a registration checks that a name is
/// free and saves it.
/// </summary>
public interface IPlayerNameGate
{
    /// <summary>
    /// Waits for the name's lock; dispose the result to release it. A cancelled wait throws
    /// <see cref="OperationCanceledException"/> without taking the lock, so there is nothing to release.
    /// </summary>
    Task<IDisposable> AcquireAsync(string name, CancellationToken cancellationToken);
}
