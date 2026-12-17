using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Exceptions;
using CS2_GEO.Game;
using CS2_GEO.Observability;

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
    TimeProvider time,
    ILogger<MatchRoundService> logger) : IMatchRoundService
{
    public async Task<SubmitGuessResult> SubmitGuessAsync(int matchId, int playerId, int roundNumber, double x, double y, CancellationToken cancellationToken)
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

        var result = calculator.Calculate(new Point(x, y), currentRound.Location.ToPoint());
        var guess = new PlayerGuess
        {
            MatchRoundId = currentRound.Id,
            PlayerId = playerId,
            X = x,
            Y = y,
            Distance = currentRound.Location.ToMapUnits(result.Distance),
            Score = result.Score,
            SubmittedAt = time.GetUtcNow().UtcDateTime,
        };

        participant.TotalScore += result.Score;
        await matches.AddGuessAsync(guess, CancellationToken.None);
        metrics.GuessScored(GameMode.Multiplayer, result.Score);
        await notifier.PlayerGuessedAsync(match.LobbyId, new PlayerGuessedDto(roundNumber, playerId));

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
        round.CompletedAt = time.GetUtcNow().UtcDateTime;
        await matches.SaveChangesAsync(CancellationToken.None);

        var results = guesses
            .Select(g => new PlayerRoundResultDto(
                g.PlayerId,
                match.Participants.First(p => p.PlayerId == g.PlayerId).Player.Nickname,
                g.X,
                g.Y,
                g.Distance,
                g.Score,
                tierClassifier.Classify(g.Score).ToString()))
            .ToList();

        var nextRound = match.Rounds
            .OrderBy(r => r.RoundNumber)
            .FirstOrDefault(r => r.RoundNumber > round.RoundNumber);

        await notifier.RoundCompletedAsync(match.LobbyId, new RoundCompletedDto(
            round.RoundNumber,
            round.Location.X,
            round.Location.Y,
            results,
            nextRound?.ToMatchRoundDto(),
            match.ToStandings(),
            calculator.MaxScore));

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

        await notifier.MatchFinishedAsync(match.LobbyId, match.ToStandings());

        // Nothing changes a finished lobby any more, so its lock can go.
        gate.Forget(match.LobbyId);
    }
}
