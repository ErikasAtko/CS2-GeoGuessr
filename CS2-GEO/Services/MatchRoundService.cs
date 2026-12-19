using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Exceptions;
using CS2_GEO.Game;
using CS2_GEO.Observability;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

// Locking, broadcasts and cancellation follow the same rules as MatchService.
public class MatchRoundService(
    IMatchRepository matches,
    IScoreCalculator calculator,
    IScoreTierClassifier tierClassifier,
    ILobbyGate gate,
    ILobbyPresence presence,
    IMatchNotifier notifier,
    IGameActivityMetrics metrics,
    IRoundDeadlines deadlines,
    IOptions<MatchOptions> options,
    TimeProvider time,
    ILogger<MatchRoundService> logger) : IMatchRoundService
{
    public async Task<SubmitGuessResult> SubmitGuessAsync(int matchId, int playerId, int roundNumber, Point point, CancellationToken cancellationToken)
    {
        var lobbyId = await matches.GetLobbyIdAsync(matchId, cancellationToken);
        if (lobbyId is null)
            return new SubmitGuessResult(null, SubmitGuessError.MatchNotFound);

        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var match = (await matches.GetByIdAsync(matchId, cancellationToken))!;
        if (match.Status != MatchStatus.InProgress)
            return new SubmitGuessResult(null, SubmitGuessError.MatchFinished);

        var participant = match.Participants.FirstOrDefault(p => p.PlayerId == playerId);
        if (participant is null)
            return new SubmitGuessResult(null, SubmitGuessError.NotAParticipant);

        var currentRound = match.CurrentRound();
        if (currentRound is null)
            return new SubmitGuessResult(null, SubmitGuessError.MatchFinished);
        if (currentRound.RoundNumber != roundNumber)
            throw new RoundClosedException(roundNumber);
        if (currentRound.Guesses.Any(g => g.PlayerId == playerId))
            return new SubmitGuessResult(null, SubmitGuessError.AlreadyGuessed);

        var now = time.GetUtcNow().UtcDateTime;
        if (IsOver(currentRound, now))
        {
            await CloseOutOfTimeAsync(match, currentRound);
            throw new RoundClosedException(roundNumber);
        }

        var result = calculator.Calculate(point, currentRound.Location.ToPoint());
        var guess = new PlayerGuess
        {
            MatchRoundId = currentRound.Id,
            PlayerId = playerId,
            X = point.X,
            Y = point.Y,
            Floor = point.Floor,
            Distance = currentRound.Location.ToMapUnits(result.Distance),
            Score = result.Score,
            SubmittedAt = now,
        };

        participant.TotalScore += result.Score;

        // The first guess leaves everyone else a short while. A later one would only move the deadline back,
        // which never happens: it can only come earlier.
        var shortened = now + options.Value.TimeAfterFirstGuess;
        var deadlineMoved = currentRound.Deadline is { } deadline && shortened < deadline;
        if (deadlineMoved)
            currentRound.Deadline = shortened;

        // Saves the round's new deadline too, in the same transaction as the guess.
        await matches.AddGuessAsync(guess, CancellationToken.None);
        metrics.GuessScored(GameMode.Multiplayer, result.Score);
        if (deadlineMoved)
            deadlines.RoundEndsAt(matchId, roundNumber, currentRound.Deadline!.Value);
        await notifier.PlayerGuessedAsync(match.LobbyId, new PlayerGuessedDto(roundNumber, playerId, currentRound.TimeLeftMs(now)));

        await CompleteRoundIfDoneAsync(match, currentRound);

        return new SubmitGuessResult(new SubmitGuessAckDto(result.Score), null);
    }

    public async Task HandlePlayerLeftAsync(int lobbyId)
    {
        using var _ = await gate.AcquireAsync(lobbyId, CancellationToken.None);

        var match = await matches.GetInProgressByLobbyIdAsync(lobbyId, CancellationToken.None);
        var currentRound = match?.CurrentRound();
        if (match is null || currentRound is null)
            return;

        await CompleteRoundIfDoneAsync(match, currentRound);
    }

    public async Task<DateTime?> CloseExpiredRoundAsync(int matchId, int roundNumber)
    {
        var lobbyId = await matches.GetLobbyIdAsync(matchId, CancellationToken.None);
        if (lobbyId is null)
            return null;

        using var _ = await gate.AcquireAsync(lobbyId.Value, CancellationToken.None);

        var match = (await matches.GetByIdAsync(matchId, CancellationToken.None))!;
        var currentRound = match.Status == MatchStatus.InProgress ? match.CurrentRound() : null;

        // Everyone guessed in time.
        if (currentRound is null || currentRound.RoundNumber != roundNumber)
            return null;
        if (!IsOver(currentRound, time.GetUtcNow().UtcDateTime))
            return currentRound.Deadline;

        await CloseOutOfTimeAsync(match, currentRound);
        return null;
    }

    // Unlike CompleteRoundIfDoneAsync this closes the round even if nobody guessed: the time is up for everyone.
    private async Task CloseOutOfTimeAsync(Match match, MatchRound round)
    {
        var guesses = await matches.GetGuessesForRoundAsync(round.Id, CancellationToken.None);
        logger.LogInformation(
            "Round {RoundNumber} of match {MatchId} ran out of time with {GuessCount} of {PlayerCount} guesses",
            round.RoundNumber, match.Id, guesses.Count, match.Participants.Count);
        await CompleteRoundAsync(match, round, guesses);
    }

    // A guess that left the browser right as time ran out still counts if it arrives within the grace period.
    private bool IsOver(MatchRound round, DateTime now) =>
        round.Deadline is { } deadline && now >= deadline + options.Value.LateGuessGrace;

    /// <summary>
    /// Closes the round once nobody still connected is left to guess. Players who disconnected don't
    /// hold it open (they just score nothing for it), but a round with no guesses at all stays open,
    /// so a lobby where everyone dropped doesn't skip through its remaining rounds.
    /// </summary>
    private async Task CompleteRoundIfDoneAsync(Match match, MatchRound round)
    {
        // A fresh DB read, not the in-memory round.Guesses collection: EF Core's automatic
        // fixup of an already-loaded navigation after Add() isn't guaranteed to have happened yet,
        // so checking the in-memory collection here made round completion miss broadcasts.
        var guesses = await matches.GetGuessesForRoundAsync(round.Id, CancellationToken.None);
        if (guesses.Count == 0)
            return;

        var guessed = guesses.Select(g => g.PlayerId).ToHashSet();
        var online = presence.OnlinePlayers(match.LobbyId);
        var stillWaitingOnSomeone = match.Participants.Any(p => !guessed.Contains(p.PlayerId) && online.Contains(p.PlayerId));
        if (stillWaitingOnSomeone)
            return;

        await CompleteRoundAsync(match, round, guesses);
    }

    private async Task CompleteRoundAsync(Match match, MatchRound round, List<PlayerGuess> guesses)
    {
        var now = time.GetUtcNow().UtcDateTime;
        round.CompletedAt = now;

        var nextRound = match.Rounds
            .OrderBy(r => r.RoundNumber)
            .FirstOrDefault(r => r.RoundNumber > round.RoundNumber);

        // The next round's clock starts once the players have seen these results and moved on to it.
        if (nextRound is not null)
            nextRound.Deadline = now + options.Value.ResultsShownFor + options.Value.RoundDuration;

        await matches.SaveChangesAsync(CancellationToken.None);
        if (nextRound is not null)
            deadlines.RoundEndsAt(match.Id, nextRound.RoundNumber, nextRound.Deadline!.Value);

        var results = guesses.ToRoundResults(match, tierClassifier);

        await notifier.RoundCompletedAsync(match.LobbyId, new RoundCompletedDto(
            round.RoundNumber,
            round.Location.X,
            round.Location.Y,
            round.Location.Floor,
            results,
            nextRound?.ToMatchRoundDto(),
            match.ToStandings(),
            calculator.MaxScore,
            nextRound?.TimeLeftMs(now)));

        if (nextRound is null)
            await FinishMatchAsync(match);
    }

    private async Task FinishMatchAsync(Match match)
    {
        match.Status = MatchStatus.Finished;
        match.FinishedAt = time.GetUtcNow().UtcDateTime;
        match.Lobby.Status = LobbyStatus.Finished;
        await matches.SaveChangesAsync(CancellationToken.None);
        logger.LogInformation("Match {MatchId} in lobby {LobbyId} finished", match.Id, match.LobbyId);

        await notifier.MatchFinishedAsync(match.LobbyId, match.ToMatchSummaryDto(tierClassifier, calculator.MaxScore));
    }
}
