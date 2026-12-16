using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum SubmitGuessError
{
    MatchNotFound,
    NotAParticipant,
    MatchFinished,
    AlreadyGuessed,
}

public record SubmitGuessResult(SubmitGuessAckDto? Ack, SubmitGuessError? Error);

/// <summary>
/// Plays the rounds of a match that has started (see <see cref="IMatchService"/>): scores guesses, closes a round
/// once nobody is left to guess, and finishes the match after the last one.
/// </summary>
public interface IMatchRoundService
{
    /// <summary>
    /// Scores a player's guess. Throws <see cref="Exceptions.RoundClosedException"/> if that round has already ended.
    /// The <paramref name="cancellationToken"/> works as in <see cref="IMatchService"/>.
    /// </summary>
    Task<SubmitGuessResult> SubmitGuessAsync(int matchId, int playerId, int roundNumber, double x, double y, CancellationToken cancellationToken);

    /// <summary>
    /// Called when a player's last live connection to a lobby drops. Closes the current round if
    /// everyone still online has guessed, so one closed tab can't stall the match for everyone.
    /// Takes no cancellation token: it runs after a disconnect, when the connection's own token has
    /// already fired, and stopping halfway would leave the round stuck.
    /// </summary>
    Task HandlePlayerLeftAsync(int lobbyId);
}
