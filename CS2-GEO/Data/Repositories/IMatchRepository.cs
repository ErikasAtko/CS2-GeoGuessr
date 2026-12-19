using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

/// <summary>What the services need from stored matches, without saying where they are stored (Dependency Inversion).</summary>
public interface IMatchRepository
{
    /// <summary>
    /// The match for an id, with its lobby, rounds (locations + their maps), guesses, and
    /// participants (+ players) all loaded - everything a round-completion check needs.
    /// </summary>
    Task<Match?> GetByIdAsync(int id, CancellationToken cancellationToken);

    /// <summary>The lobby's running match, loaded like <see cref="GetByIdAsync"/>, or <c>null</c> if none is in progress.</summary>
    Task<Match?> GetInProgressByLobbyIdAsync(int lobbyId, CancellationToken cancellationToken);

    /// <summary>
    /// Just the lobby id of a match, without loading or tracking the match, so a caller can take
    /// that lobby's lock first and then load fresh state inside it.
    /// </summary>
    Task<int?> GetLobbyIdAsync(int matchId, CancellationToken cancellationToken);

    /// <summary>
    /// Creates a match for a lobby's current members, with a fixed round order, and flips the lobby to
    /// <see cref="LobbyStatus.InProgress"/>. The first round's deadline is saved with it, in the same save.
    /// </summary>
    Task<Match> CreateAsync(Lobby lobby, List<Location> roundLocations, DateTime firstRoundDeadline, CancellationToken cancellationToken);

    Task AddGuessAsync(PlayerGuess guess, CancellationToken cancellationToken);

    /// <summary>
    /// A fresh read of every guess submitted for a round. Deliberately a real query rather than
    /// trusting an in-memory navigation collection: EF Core's automatic fixup of an already-loaded
    /// collection after <see cref="AddGuessAsync"/> isn't guaranteed to have applied by the time
    /// the caller checks it, so relying on it made round-completion detection flaky.
    /// </summary>
    Task<List<PlayerGuess>> GetGuessesForRoundAsync(int matchRoundId, CancellationToken cancellationToken);

    /// <summary>The deadline of every started round that hasn't closed yet, in matches still in progress.</summary>
    Task<List<RoundDeadline>> GetRunningRoundDeadlinesAsync(CancellationToken cancellationToken);

    /// <summary>Persists whatever changes the caller already made to tracked entities (e.g. a participant's running score, match/lobby status).</summary>
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
