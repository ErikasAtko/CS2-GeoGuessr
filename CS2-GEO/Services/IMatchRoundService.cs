using CS2_GEO.Dtos;
using CS2_GEO.Game;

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
/// once nobody is left to guess or its time is up, and finishes the match after the last one.
/// </summary>
public interface IMatchRoundService
{
    /// <summary>
    /// Scores a player's guess. Throws <see cref="Exceptions.RoundClosedException"/> if that round has already ended
    /// or its time is up; a round whose time is up is closed first, as <see cref="CloseExpiredRoundAsync"/> would.
    /// The first guess of a round shortens its deadline (see <see cref="IRoundClock"/>).
    /// The <paramref name="cancellationToken"/> works as in <see cref="IMatchService"/>.
    /// </summary>
    Task<SubmitGuessResult> SubmitGuessAsync(int matchId, int playerId, int roundNumber, Point point, CancellationToken cancellationToken);

    /// <summary>
    /// Called when a player's last live connection to a lobby drops. Closes the current round if
    /// everyone still online has guessed, so one closed tab can't stall the match for everyone. Does nothing if
    /// nobody is online any more (see <see cref="ILobbyService.CloseIfAbandonedAsync"/>).
    /// Takes no cancellation token: it runs after a disconnect, when the connection's own token has
    /// already fired, and stopping halfway would leave the round stuck.
    /// </summary>
    Task HandlePlayerLeftAsync(int lobbyId);

    /// <summary>
    /// Called by <see cref="IRoundDeadlines"/> when a round's time may be up. Closes it if it is still open and its
    /// deadline has passed (<see cref="IRoundClock.IsOver"/>); whoever hasn't guessed scores nothing.
    /// While nobody is online the round stays open, so a match everyone left never finishes by itself.
    /// Does nothing otherwise, so a wait for a deadline that has since moved, or for a round that already closed,
    /// is harmless. Takes no cancellation token, for the same reason as <see cref="HandlePlayerLeftAsync"/>.
    /// </summary>
    /// <returns>
    /// The round's deadline if it is still open and not due yet, so the caller can wait out the rest; the current time
    /// if it is due but nobody is online, so the caller tries again shortly; <c>null</c> once it is closed, or if it is
    /// gone or has no deadline.
    /// </returns>
    Task<DateTime?> CloseExpiredRoundAsync(int matchId, int roundNumber);
}
