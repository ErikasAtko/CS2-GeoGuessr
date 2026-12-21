using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum StartMatchError
{
    LobbyNotFound,
    NotHost,
    AlreadyStarted,
    NotEnoughPlayers,
    NotEveryoneReady,
    NoLocationsFound,
}

public enum MatchSummaryError
{
    MatchNotFound,
    NotAParticipant,
    NotFinished,
}

public record MatchSummaryResult(MatchSummaryDto? Summary, MatchSummaryError? Error);

public record StartMatchResult(StartMatchResultDto? Match, StartMatchError? Error);

/// <summary>
/// Starts matches and resumes players into them; <see cref="IMatchRoundService"/> plays their rounds.
/// <para>
/// The <c>cancellationToken</c> only cancels the reading and waiting before a request changes anything.
/// Once a method starts writing, it finishes the write and the broadcasts that go with it even if the
/// caller gives up, so a closed tab can't leave a match half-started or a round never completed.
/// </para>
/// </summary>
public interface IMatchService
{
    Task<StartMatchResult> StartAsync(string joinCode, int requestingPlayerId, CancellationToken cancellationToken);

    /// <summary>The lobby's in-progress match and its current (not yet completed) round, or <c>null</c> if no match is running there. Used to resume a client that only has a guest token.</summary>
    Task<StartMatchResultDto?> GetCurrentStateAsync(int lobbyId, CancellationToken cancellationToken);

    /// <summary>The final standings of a finished match, as sent to everyone when it ended. For one of its players whose connection was gone at that moment.</summary>
    Task<MatchSummaryResult> GetSummaryAsync(int matchId, int playerId, CancellationToken cancellationToken);
}
