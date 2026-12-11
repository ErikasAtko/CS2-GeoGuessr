using CS2_GEO.Auth;

namespace CS2_GEO.Services;

/// <summary>
/// One lock per player name, ignoring case, held while a guest sign-in or a registration checks that a name
/// is free and saves it. Without it two requests for the same name could both pass the check before either
/// was saved: a guest and an account both called "Bob", or two separate guests "Bob". Registered as a
/// singleton for the same reason as <see cref="LobbyGate"/>.
/// <para>
/// Unlike lobbies, names never finish, so a lock per name would grow for the life of the process. Names
/// share a fixed set of locks instead, each name always the same one: two different names occasionally
/// wait for each other for a moment, which is harmless.
/// </para>
/// </summary>
public class PlayerNameGate
{
    private const int LockCount = 64;

    private readonly SemaphoreSlim[] _locks = Enumerable.Range(0, LockCount).Select(_ => new SemaphoreSlim(1, 1)).ToArray();

    /// <summary>
    /// Waits for the name's lock; dispose the result to release it. A cancelled wait throws
    /// <see cref="OperationCanceledException"/> without taking the lock, so there is nothing to release.
    /// </summary>
    public async Task<IDisposable> AcquireAsync(string name, CancellationToken cancellationToken)
    {
        // Normalized the way the unique username index compares names, so "Bob" and "bob" share a lock.
        var hash = (uint)AccountRules.NormalizeUsername(name).GetHashCode(StringComparison.Ordinal);
        var semaphore = _locks[hash % LockCount];
        await semaphore.WaitAsync(cancellationToken);
        return new SemaphoreReleaser(semaphore);
    }
}
