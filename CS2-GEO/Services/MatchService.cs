using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Observability;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Services;

public class MatchService(
    IMatchRepository matches,
    ILobbyRepository lobbies,
    ILocationRepository locations,
    ILobbyGate gate,
    IMatchNotifier notifier,
    IGameActivityMetrics metrics,
    IRoundDeadlines deadlines,
    IOptions<MatchOptions> options,
    TimeProvider time,
    ILogger<MatchService> logger) : IMatchService
{
    private const int MinPlayers = 2;

    // Every method here and in MatchRoundService that reads lobby/match state and then acts on it takes
    // the lobby's lock first and only then loads that state, so the read is fresh and no other request
    // can change it mid-way. Broadcasts go out while still holding the lock, so clients receive them in
    // the order the changes happened.
    //
    // The request's cancellationToken covers only the reads and the wait for the lock. Every write,
    // and everything after it, uses CancellationToken.None (see IMatchService): a match or round
    // must never be left half-done because one player closed their tab mid-request.

    public async Task<StartMatchResult> StartAsync(string joinCode, int requestingPlayerId, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return new StartMatchResult(null, StartMatchError.LobbyNotFound);

        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        if (lobby.HostPlayerId != requestingPlayerId)
            return new StartMatchResult(null, StartMatchError.NotHost);
        if (lobby.Status != LobbyStatus.Waiting)
            return new StartMatchResult(null, StartMatchError.AlreadyStarted);
        if (lobby.Members.Count < MinPlayers)
            return new StartMatchResult(null, StartMatchError.NotEnoughPlayers);
        if (!lobby.EveryoneReady())
            return new StartMatchResult(null, StartMatchError.NotEveryoneReady);

        var draw = await locations.DrawAcrossMapsAsync(lobby.MapCodes, lobby.RoundCount, cancellationToken);
        if (draw.Locations.Count == 0)
            return new StartMatchResult(null, StartMatchError.NoLocationsFound);

        var match = await matches.CreateAsync(lobby, draw.Locations, CancellationToken.None);

        // Nothing has been played yet, so the current round is the first one. Its clock starts now.
        var firstRound = match.CurrentRound()!;
        var now = time.GetUtcNow().UtcDateTime;
        firstRound.Deadline = now + options.Value.RoundDuration;
        await matches.SaveChangesAsync(CancellationToken.None);
        deadlines.RoundEndsAt(match.Id, firstRound.RoundNumber, firstRound.Deadline.Value);

        metrics.GameStarted(GameMode.Multiplayer);
        logger.LogInformation(
            "Match {MatchId} started in lobby {LobbyId}: {PlayerCount} players, {RoundCount} rounds",
            match.Id, lobby.Id, match.Participants.Count, match.Rounds.Count);

        var dto = match.ToStartMatchResultDto(firstRound, now);
        await notifier.MatchStartedAsync(lobby.Id, dto);

        return new StartMatchResult(dto, null);
    }

    // Read-only, so unlike starting a match this doesn't take the lobby's lock: a resuming client
    // briefly seeing a round that's about to close is fine, it'll be corrected by the next broadcast.
    public async Task<StartMatchResultDto?> GetCurrentStateAsync(int lobbyId, CancellationToken cancellationToken)
    {
        var match = await matches.GetInProgressByLobbyIdAsync(lobbyId, cancellationToken);
        var currentRound = match?.CurrentRound();
        return match is null || currentRound is null ? null : match.ToStartMatchResultDto(currentRound, time.GetUtcNow().UtcDateTime);
    }
}
