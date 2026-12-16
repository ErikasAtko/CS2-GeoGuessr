using System.Collections.Concurrent;

namespace CS2_GEO.Services;

/// <summary>
/// One lock per lobby, held while anything changes that lobby's state: a player joining, the host
/// starting the match, a guess being scored, or a player dropping out of a round. Serializing those
/// stops two requests from both passing the same status check (two matches for one lobby, a join
/// slipping in after the match snapshot, a round completing twice). Registered as a singleton on
/// purpose: the lock has to outlive any one request's scoped services to actually guard anything.
/// </summary>
public class LobbyGate : ILobbyGate
{
    private readonly ConcurrentDictionary<int, SemaphoreSlim> _locks = new();

    public async Task<IDisposable> AcquireAsync(int lobbyId, CancellationToken cancellationToken)
    {
        var semaphore = _locks.GetOrAdd(lobbyId, _ => new SemaphoreSlim(1, 1));
        await semaphore.WaitAsync(cancellationToken);
        return new SemaphoreReleaser(semaphore);
    }

    // So the dictionary doesn't grow for the life of the process. Anyone already waiting keeps their
    // reference to the semaphore.
    public void Forget(int lobbyId) => _locks.TryRemove(lobbyId, out _);
}
