using System.Security.Cryptography;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Exceptions;

namespace CS2_GEO.Services;

public class LobbyService(
    ILobbyRepository lobbies,
    ILobbyGate gate,
    ILobbyNotifier notifier,
    ILobbyPresence presence,
    ILobbyDepartures departures) : ILobbyService
{
    private const string JoinCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I - avoids ambiguity when read aloud

    public async Task<CreateLobbyResult> CreateAsync(int hostPlayerId, string? mapCode, int roundCount, CancellationToken cancellationToken)
    {
        if (roundCount < 1)
            return new CreateLobbyResult(null, CreateLobbyError.TooFewRounds);

        // One save that nothing else waits on, so the request's token can cancel it whole.
        var lobby = await lobbies.CreateAsync(hostPlayerId, GenerateJoinCode(), mapCode, roundCount, cancellationToken);
        departures.PlayerJoined(lobby.Id, hostPlayerId);

        return new CreateLobbyResult(lobby.ToLobbyDto(), null);
    }

    public async Task<JoinLobbyResult> JoinAsync(string joinCode, int playerId, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return new JoinLobbyResult(null, JoinLobbyError.NotFound);

        // Same lock as starting the match: two players racing for the last slot must not both
        // succeed, and nobody may join after the host's start has already snapshotted the members.
        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        if (lobby.Status != LobbyStatus.Waiting)
            return new JoinLobbyResult(null, JoinLobbyError.AlreadyStarted);
        if (lobby.Members.Any(m => m.PlayerId == playerId))
            return new JoinLobbyResult(lobby.ToLobbyDto(), null); // already a member - joining again is a no-op, not an error
        if (lobby.Members.Count >= lobby.MaxPlayers)
            throw new LobbyFullException(lobby.Id);

        // From here on the lobby has changed, so finish even if the caller gives up: everyone else
        // still needs the LobbyUpdated broadcast with the new member.
        await lobbies.AddMemberAsync(lobby.Id, playerId, CancellationToken.None);
        departures.PlayerJoined(lobby.Id, playerId);

        var refreshed = await lobbies.GetByJoinCodeAsync(joinCode, CancellationToken.None);
        var dto = refreshed!.ToLobbyDto();

        // Push the fresh member list to everyone already connected to this lobby. Sent while
        // still holding the lock so it can't arrive after a MatchStarted that came later.
        await notifier.LobbyUpdatedAsync(dto);

        return new JoinLobbyResult(dto, null);
    }

    public async Task<LeaveLobbyError?> LeaveAsync(string joinCode, int playerId, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return LeaveLobbyError.NotFound;

        // Same lock as joining and starting: a match must not start with a player who has just left, and the
        // host can't hand over to someone whose own leave is half done.
        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        var membership = lobby.Members.FirstOrDefault(m => m.PlayerId == playerId);
        if (membership is null)
            return null;
        if (lobby.Status == LobbyStatus.InProgress)
            return LeaveLobbyError.AlreadyStarted;

        await RemoveMembersAsync(lobby, [membership]);
        return null;
    }

    public async Task<SetReadyResult> SetReadyAsync(string joinCode, int playerId, bool ready, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return new SetReadyResult(null, SetReadyError.NotFound);

        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        var membership = lobby.Members.FirstOrDefault(m => m.PlayerId == playerId);
        if (membership is null)
            return new SetReadyResult(null, SetReadyError.NotAMember);
        if (lobby.Status != LobbyStatus.Waiting)
            return new SetReadyResult(null, SetReadyError.AlreadyStarted);
        if (lobby.CountsAsReady(membership) == ready || playerId == lobby.HostPlayerId)
            return new SetReadyResult(lobby.ToLobbyDto(), null);

        await lobbies.SetReadyAsync(membership, ready, CancellationToken.None);

        var dto = lobby.ToLobbyDto();
        await notifier.LobbyUpdatedAsync(dto);

        return new SetReadyResult(dto, null);
    }

    public async Task<ReopenLobbyResult> ReopenAsync(string joinCode, int playerId, CancellationToken cancellationToken)
    {
        var lobbyId = await lobbies.GetIdByJoinCodeAsync(joinCode, cancellationToken);
        if (lobbyId is null)
            return new ReopenLobbyResult(null, ReopenLobbyError.NotFound);

        using var _ = await gate.AcquireAsync(lobbyId.Value, cancellationToken);

        var lobby = (await lobbies.GetByJoinCodeAsync(joinCode, cancellationToken))!;
        if (lobby.HostPlayerId != playerId || lobby.Members.All(m => m.PlayerId != playerId))
            return new ReopenLobbyResult(null, ReopenLobbyError.NotHost);
        if (lobby.Status == LobbyStatus.InProgress)
            return new ReopenLobbyResult(null, ReopenLobbyError.AlreadyStarted);
        if (lobby.Status == LobbyStatus.Waiting)
            return new ReopenLobbyResult(lobby.ToLobbyDto(), null); // a second click or another tab got there first

        lobby.Reopen();
        await lobbies.SaveAsync(lobby, CancellationToken.None);

        // Whoever has closed the tab since the match ended gets the same time to come back as a player who just
        // joined, and is out after that.
        foreach (var member in lobby.Members)
            departures.PlayerJoined(lobby.Id, member.PlayerId);

        var dto = lobby.ToLobbyDto();
        await notifier.LobbyUpdatedAsync(dto);

        return new ReopenLobbyResult(dto, null);
    }

    public async Task RemoveDisconnectedAsync(int lobbyId, DateTime joinedBefore, Func<int, bool> graceIsOver, CancellationToken cancellationToken)
    {
        using var _ = await gate.AcquireAsync(lobbyId, cancellationToken);

        var lobby = await lobbies.GetByIdAsync(lobbyId, cancellationToken);
        if (lobby is null || lobby.Status != LobbyStatus.Waiting)
            return;

        var online = presence.OnlinePlayers(lobbyId);
        var gone = lobby.Members
            .Where(m => m.JoinedAt < joinedBefore && !online.Contains(m.PlayerId) && graceIsOver(m.PlayerId))
            .ToList();
        if (gone.Count > 0)
            await RemoveMembersAsync(lobby, gone);
    }

    public async Task<bool> CloseIfAbandonedAsync(int lobbyId, CancellationToken cancellationToken)
    {
        // Same lock as guessing and closing a round, so the match can't finish while it is being deleted.
        using var _ = await gate.AcquireAsync(lobbyId, cancellationToken);

        var lobby = await lobbies.GetByIdAsync(lobbyId, cancellationToken);
        if (lobby is null || lobby.Status != LobbyStatus.InProgress || presence.OnlinePlayers(lobbyId).Count > 0)
            return false;

        await lobbies.CloseWithoutResultsAsync(lobby, CancellationToken.None);

        // For a player who came back at this very moment: their page would keep showing a match that is gone.
        await notifier.LobbyUpdatedAsync(lobby.ToLobbyDto());
        gate.Forget(lobbyId);
        return true;
    }

    // Call while holding the lobby's lock. The player who joined first of those staying becomes host if the
    // host is leaving, and the lobby closes when nobody stays: nobody could start it, and its code stops
    // letting anyone in.
    private async Task RemoveMembersAsync(Lobby lobby, IReadOnlyCollection<LobbyMembership> leaving)
    {
        var next = lobby.Members.Except(leaving).OrderBy(m => m.JoinedAt).ThenBy(m => m.Id).FirstOrDefault();
        if (next is null)
            lobby.Status = LobbyStatus.Finished;
        else if (leaving.Any(m => m.PlayerId == lobby.HostPlayerId))
            lobby.HostPlayerId = next.PlayerId;

        // From here on, finish even if the caller gives up, like JoinAsync: the others need the broadcast.
        await lobbies.RemoveMembersAsync(lobby, leaving, CancellationToken.None);

        // Also when the lobby just closed: the same player may still have it open in another tab, which would
        // otherwise keep showing a lobby that no longer exists.
        await notifier.LobbyUpdatedAsync(lobby.ToLobbyDto());

        if (next is null)
            gate.Forget(lobby.Id);
    }

    public async Task<LobbyDto?> GetCurrentAsync(int playerId, CancellationToken cancellationToken)
    {
        var lobby = await lobbies.GetActiveForPlayerAsync(playerId, cancellationToken);
        return lobby?.ToLobbyDto();
    }

    private static string GenerateJoinCode()
    {
        var bytes = RandomNumberGenerator.GetBytes(6);
        return new string(bytes.Select(b => JoinCodeAlphabet[b % JoinCodeAlphabet.Length]).ToArray());
    }
}
