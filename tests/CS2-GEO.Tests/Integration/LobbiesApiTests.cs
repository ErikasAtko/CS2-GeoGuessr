using System.Net;
using System.Net.Http.Json;
using CS2_GEO.Dtos;
using CS2_GEO.Services;
using Microsoft.Extensions.DependencyInjection;

namespace CS2_GEO.Tests.Integration;

public class LobbiesApiTests(Cs2GeoApiFactory factory) : IAsyncDisposable
{
    private readonly List<TestPlayer> _crowd = [];

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CreateGuestSession_BlankNickname_Returns400()
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname = "   " }, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // No password backs a guest: typing a taken guest name reclaims that player, token and all. Uses the
    // raw client, not TestPlayer.CreateAsync, which uniquifies nicknames so unrelated tests sharing
    // the one database (Cs2GeoApiFactory) don't reconnect into each other's players - here the
    // collision is exactly what's under test, so both calls need the identical literal nickname.
    [Fact]
    public async Task CreateGuestSession_SameNicknameAgain_ReconnectsToTheSamePlayer()
    {
        var nickname = $"Bob-{Guid.NewGuid():N}"[..32];
        var first = await CreateSessionAsync(nickname);

        var second = await CreateSessionAsync(nickname);

        Assert.Equal(first.PlayerId, second.PlayerId);
        Assert.NotEqual(first.Token, second.Token);
    }

    // Matching is case-insensitive, and the response always carries the name as it was first
    // stored - so a client that typed "bob" sees "Bob" and can't silently fork a second player.
    [Fact]
    public async Task CreateGuestSession_SameNicknameDifferentCase_ReconnectsToTheSamePlayer()
    {
        var nickname = $"Bob-{Guid.NewGuid():N}"[..32];
        var first = await CreateSessionAsync(nickname);

        var second = await CreateSessionAsync(nickname.ToUpperInvariant());

        Assert.Equal(first.PlayerId, second.PlayerId);
        Assert.Equal(nickname, second.Nickname);
    }

    // '_' and '%' are wildcards in the case-insensitive LIKE match; escaped, they only match a guest
    // literally named that, so "Bob_" can't reclaim "Bobx".
    [Fact]
    public async Task CreateGuestSession_NicknameWithLikeWildcard_DoesNotReclaimAnotherGuest()
    {
        var nickname = $"Bob-{Guid.NewGuid():N}"[..32];
        var bob = await CreateSessionAsync(nickname);

        var wildcard = await CreateSessionAsync(nickname[..^1] + "_");

        Assert.NotEqual(bob.PlayerId, wildcard.PlayerId);
    }

    private async Task<GuestSessionDto> CreateSessionAsync(string nickname)
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/guest-sessions", new { nickname }, Cancellation);
        return (await response.Content.ReadFromJsonAsync<GuestSessionDto>(Cancellation))!;
    }

    // The token from the guest session is what identifies the player on every later request.
    [Fact]
    public async Task CreateLobby_WithGuestToken_CallerBecomesTheHost()
    {
        await using var host = await TestPlayer.CreateAsync(factory);

        var lobby = await host.CreateLobbyAsync(rounds: 3);

        var member = Assert.Single(lobby.Members);
        Assert.Equal(host.Id, member.PlayerId);
        Assert.True(member.IsHost);
        Assert.Equal("Waiting", lobby.Status);
    }

    [Fact]
    public async Task CreateLobby_WithoutGuestToken_Returns401()
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/lobbies", new { roundCount = 3 }, Cancellation);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task CreateLobby_ZeroRounds_Returns400()
    {
        await using var host = await TestPlayer.CreateAsync(factory);

        var response = await host.Http.PostAsJsonAsync("/api/lobbies", new { roundCount = 0 }, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Join_UnknownCode_Returns404()
    {
        await using var player = await TestPlayer.CreateAsync(factory);

        var response = await player.JoinAsync("NOPE00");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // The frontend may send the join again (a double click, a retry); that must not add a second membership.
    [Fact]
    public async Task Join_SamePlayerTwice_IsOnlyAMemberOnce()
    {
        await using var host = await TestPlayer.CreateAsync(factory);
        await using var guest = await TestPlayer.CreateAsync(factory);
        var lobby = await host.CreateLobbyAsync(rounds: 3);

        await guest.JoinAsync(lobby.JoinCode);
        var second = await guest.JoinAsync(lobby.JoinCode);

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var members = (await second.Content.ReadFromJsonAsync<LobbyDto>(Cancellation))!.Members;
        Assert.Single(members, m => m.PlayerId == guest.Id);
    }

    // LobbyFullException, thrown by LobbyService when the cap is reached, becomes 409 Conflict with a message.
    [Fact]
    public async Task Join_FullLobby_Returns409()
    {
        var players = await CreatePlayersAsync(9);
        var lobby = await players[0].CreateLobbyAsync(rounds: 3);
        foreach (var player in players[1..8])
            (await player.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        var response = await players[8].JoinAsync(lobby.JoinCode);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("full", await response.Content.ReadAsStringAsync(Cancellation));
    }

    // Three players ask for the last free slot at the same moment. Without LobbyGate all three could
    // pass the "is there room?" check before any of them is saved, and the lobby would end up with 10.
    [Fact]
    public async Task Join_ThreePlayersRaceForTheLastSlot_ExactlyOneGetsIn()
    {
        var players = await CreatePlayersAsync(10);
        var host = players[0];
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        foreach (var player in players[1..7])
            (await player.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        var responses = await Task.WhenAll(players[7..].Select(p => p.JoinAsync(lobby.JoinCode)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Equal(2, responses.Count(r => r.StatusCode == HttpStatusCode.Conflict));
        var final = await (await host.JoinAsync(lobby.JoinCode)).Content.ReadFromJsonAsync<LobbyDto>(Cancellation);
        Assert.Equal(lobby.MaxPlayers, final!.Members.Count);
    }

    // What a reloaded page sees: it only has the guest token, so this is how it finds out whether
    // it was in a lobby or a match at all.
    [Fact]
    public async Task GetCurrent_NotInAnyLobby_Returns404()
    {
        await using var player = await TestPlayer.CreateAsync(factory);

        var response = await player.GetCurrentAsync();

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task GetCurrent_WithoutGuestToken_Returns401()
    {
        var response = await factory.CreateClient().GetAsync("/api/lobbies/current", Cancellation);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task GetCurrent_LobbyNotStartedYet_ReturnsLobbyAndNoMatch()
    {
        await using var host = await TestPlayer.CreateAsync(factory);
        var lobby = await host.CreateLobbyAsync(rounds: 2);

        var response = await host.GetCurrentAsync();

        response.EnsureSuccessStatusCode();
        var session = (await response.Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        Assert.Equal(lobby.Id, session.Lobby.Id);
        Assert.Null(session.Match);
    }

    // Also proves this returns the round that's actually open, not always round 1: by the time Alice
    // asks, round 1 has already closed and round 2 is current.
    [Fact]
    public async Task GetCurrent_MatchInProgress_ReturnsLobbyAndTheOpenRound()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        await alice.WaitForAsync<RoundCompletedDto>("RoundCompleted");

        var response = await alice.GetCurrentAsync();

        response.EnsureSuccessStatusCode();
        var session = (await response.Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        Assert.Equal(match.LobbyId, session.Lobby.Id);
        Assert.NotNull(session.Match);
        Assert.Equal(match.MatchId, session.Match!.MatchId);
        Assert.Equal(2, session.Match.Round.RoundNumber);
    }

    [Fact]
    public async Task GetCurrent_MatchAlreadyFinished_Returns404()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 1, bob);
        (await alice.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await bob.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        await alice.WaitForAsync<MatchSummaryDto>("MatchFinished");

        var response = await alice.GetCurrentAsync();

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // A player who closes the tab while their join is still waiting for the lobby's lock must not
    // be added once the lock frees up: the request's token reaches LobbyGate, so the wait itself is
    // cancelled. (ASP.NET answers such a request with 499 and only a Debug log, not a 500 error.)
    [Fact]
    public async Task Join_CancelledWhileWaitingForTheLobby_DoesNotJoin()
    {
        var host = await PlayerAsync("Host");
        var quitter = await PlayerAsync("Quitter");
        var lobby = await host.CreateLobbyAsync(rounds: 1);
        var gate = factory.Services.GetRequiredService<ILobbyGate>();
        var busy = await gate.AcquireAsync(lobby.Id, Cancellation); // another request is busy with this lobby
        using var closeTab = CancellationTokenSource.CreateLinkedTokenSource(Cancellation);
        try
        {
            var join = quitter.Http.PostAsync($"/api/lobbies/{lobby.JoinCode}/join", content: null, closeTab.Token);
            // Long enough for the request to reach the lock. A slower server only makes the test weaker
            // (cancelled earlier, still not joined), never fail by accident.
            await Task.Delay(TimeSpan.FromMilliseconds(300), Cancellation);
            await closeTab.CancelAsync();

            // If LobbyGate ignored the token, the request would keep waiting for the lock we hold and
            // this would time out instead of seeing the cancellation.
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => join.WaitAsync(TimeSpan.FromSeconds(5), Cancellation));
        }
        finally
        {
            busy.Dispose(); // even on failure, or a request stuck on the lock would hang the test run
        }

        // Take the lock once more: a join that was still queued behind it (if the token had been
        // ignored) has now run, so the check below can't pass just by being early.
        (await gate.AcquireAsync(lobby.Id, Cancellation)).Dispose();
        var current = await quitter.GetCurrentAsync();

        Assert.Equal(HttpStatusCode.NotFound, current.StatusCode);
    }

    [Fact]
    public async Task SetReady_TheOthersSeeItAndPressingAgainUndoesIt()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.ConnectAsync(lobby.Id);

        (await guest.SetReadyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.WaitForAsync<LobbyDto>("LobbyUpdated", l => l.Members.Any(m => m.PlayerId == guest.Id && m.IsReady));

        (await guest.SetReadyAsync(lobby.JoinCode, ready: false)).EnsureSuccessStatusCode();
        var current = (await (await host.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        Assert.False(Assert.Single(current.Lobby.Members, m => m.PlayerId == guest.Id).IsReady);
    }

    [Fact]
    public async Task ChangeMaps_ByTheHost_EveryoneSeesTheNewMapsAndOnlyTheHostStaysReady()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        (await guest.SetReadyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await guest.ConnectAsync(lobby.Id);
        var codes = (await host.GetMapsAsync()).Take(2).Select(m => m.Code).ToArray();

        var response = await host.ChangeMapsAsync(lobby.JoinCode, codes);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var update = await guest.WaitForAsync<LobbyDto>("LobbyUpdated", l => l.MapCodes.Count > 0);
        Assert.Equal(codes, update.MapCodes);
        Assert.False(Assert.Single(update.Members, m => m.PlayerId == guest.Id).IsReady);
        Assert.True(Assert.Single(update.Members, m => m.PlayerId == host.Id).IsReady);
    }

    [Fact]
    public async Task ChangeMaps_ByAPlayerWhoIsNotTheHost_Returns403()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        var code = (await guest.GetMapsAsync()).First().Code;

        var response = await guest.ChangeMapsAsync(lobby.JoinCode, code);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("de_nowhere")]
    public async Task ChangeMaps_NoMapsOrAMapThatCannotBePlayed_Returns400(string? codes)
    {
        var host = await PlayerAsync("Host");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        var mapCodes = codes?.Split(',', StringSplitOptions.RemoveEmptyEntries);

        var response = await host.Http.PutAsJsonAsync($"/api/lobbies/{lobby.JoinCode}/maps", new { mapCodes }, Cancellation);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // Going back to the home screen leaves the lobby: the others see them go, and they aren't put back into it.
    [Fact]
    public async Task Leave_Member_TheOthersSeeThemGoAndTheyAreNoLongerInIt()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.ConnectAsync(lobby.Id);

        var response = await guest.LeaveLobbyAsync(lobby.JoinCode);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var update = await host.WaitForAsync<LobbyDto>("LobbyUpdated", l => l.Members.Count == 1);
        Assert.Equal(host.Id, Assert.Single(update.Members).PlayerId);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetCurrentAsync()).StatusCode);
    }

    [Fact]
    public async Task Leave_Host_ThePlayerWhoJoinedNextBecomesHostAndCanStart()
    {
        var host = await PlayerAsync("Host");
        var second = await PlayerAsync("Second");
        var third = await PlayerAsync("Third");
        var lobby = await host.CreateLobbyAsync(rounds: 1);
        (await second.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        (await third.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        (await third.SetReadyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        (await host.LeaveLobbyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        var current = (await (await third.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        var newHost = Assert.Single(current.Lobby.Members, m => m.IsHost);
        Assert.Equal(second.Id, newHost.PlayerId);
        Assert.True(newHost.IsReady);
        Assert.Equal(HttpStatusCode.OK, (await second.StartAsync(lobby.JoinCode)).StatusCode);
    }

    [Fact]
    public async Task Leave_LastPlayer_ClosesTheLobby()
    {
        var host = await PlayerAsync("Host");
        var latecomer = await PlayerAsync("Latecomer");
        var lobby = await host.CreateLobbyAsync(rounds: 3);

        (await host.LeaveLobbyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NotFound, (await host.GetCurrentAsync()).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await latecomer.JoinAsync(lobby.JoinCode)).StatusCode);
    }

    // Two tabs logged in to one account are one player. Leaving in one closes the lobby, and the other has to
    // hear about it, or it keeps showing a lobby that can't be started any more.
    [Fact]
    public async Task Leave_LastPlayer_TheirOtherTabIsTold()
    {
        var host = await PlayerAsync("Host");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        await host.ConnectAsync(lobby.Id);

        (await host.LeaveLobbyAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        var update = await host.WaitForAsync<LobbyDto>("LobbyUpdated");
        Assert.Empty(update.Members);
        Assert.Equal("Finished", update.Status);
    }

    // The back button may be clicked twice: nothing to do, and no error.
    [Fact]
    public async Task Leave_NotAMember_DoesNothing()
    {
        var host = await PlayerAsync("Host");
        var stranger = await PlayerAsync("Stranger");
        var lobby = await host.CreateLobbyAsync(rounds: 3);

        var response = await stranger.LeaveLobbyAsync(lobby.JoinCode);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await host.GetCurrentAsync()).StatusCode);
    }

    [Fact]
    public async Task Leave_UnknownCode_Returns404()
    {
        var player = await PlayerAsync("Player");

        var response = await player.LeaveLobbyAsync("NOPE00");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    // Leaving mid-match would need its own rules for the rounds; the frontend offers no way out then anyway.
    [Fact]
    public async Task Leave_DuringTheMatch_Returns400()
    {
        var alice = await PlayerAsync("Alice");
        var bob = await PlayerAsync("Bob");
        var match = await alice.HostMatchAsync(rounds: 2, bob);
        var joinCode = (await (await bob.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Lobby.JoinCode;

        var response = await bob.LeaveLobbyAsync(joinCode);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(match.LobbyId, (await (await bob.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Lobby.Id);
    }

    [Fact]
    public async Task Reopen_AfterTheMatch_EveryoneIsBackInTheLobbyAndCanPlayAgain()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var joinCode = await FinishedMatchAsync(host, guest);

        var response = await host.ReopenAsync(joinCode);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var update = await guest.WaitForAsync<LobbyDto>("LobbyUpdated");
        Assert.Equal("Waiting", update.Status);
        Assert.Equal(2, update.Members.Count);
        Assert.False(Assert.Single(update.Members, m => m.PlayerId == guest.Id).IsReady);
        (await guest.SetReadyAsync(joinCode)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.OK, (await host.StartAsync(joinCode)).StatusCode);
    }

    [Fact]
    public async Task Reopen_ByAPlayerWhoIsNotTheHost_Returns403()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var joinCode = await FinishedMatchAsync(host, guest);

        var response = await guest.ReopenAsync(joinCode);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Reopen_DuringTheMatch_Returns400()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        await host.HostMatchAsync(rounds: 2, guest);
        var joinCode = (await (await host.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Lobby.JoinCode;

        var response = await host.ReopenAsync(joinCode);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // Otherwise everyone else would wait on the standings for a host who has gone to the main menu.
    [Fact]
    public async Task Leave_FinishedLobby_Host_TheNextPlayerBecomesHostAndCanReopen()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var joinCode = await FinishedMatchAsync(host, guest);

        (await host.LeaveLobbyAsync(joinCode)).EnsureSuccessStatusCode();

        var update = await guest.WaitForAsync<LobbyDto>("LobbyUpdated");
        Assert.True(Assert.Single(update.Members).IsHost);
        Assert.Equal(HttpStatusCode.OK, (await guest.ReopenAsync(joinCode)).StatusCode);
    }

    [Fact]
    public async Task CloseTab_BeforeTheMatch_LeavesTheLobby()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.ConnectAsync(lobby.Id);
        await guest.ConnectAsync(lobby.Id);

        await guest.LeaveAsync();

        var update = await host.WaitForAsync<LobbyDto>("LobbyUpdated", l => l.Members.Count == 1);
        Assert.Equal(host.Id, Assert.Single(update.Members).PlayerId);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.GetCurrentAsync()).StatusCode);
    }

    [Fact]
    public async Task CloseTab_Host_ThePlayerWhoJoinedNextBecomesHost()
    {
        var host = await PlayerAsync("Host");
        var second = await PlayerAsync("Second");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await second.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.ConnectAsync(lobby.Id);
        await second.ConnectAsync(lobby.Id);

        await host.LeaveAsync();

        var update = await second.WaitForAsync<LobbyDto>("LobbyUpdated", l => l.Members.Count == 1);
        Assert.True(Assert.Single(update.Members, m => m.PlayerId == second.Id).IsHost);
    }

    // A reload drops the connection too, and the page connects again right away: that must not leave the lobby.
    [Fact]
    public async Task CloseTab_BackWithinAFewSeconds_StaysInTheLobby()
    {
        var host = await PlayerAsync("Host");
        var guest = await PlayerAsync("Guest");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        (await guest.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();
        await host.ConnectAsync(lobby.Id);
        await guest.ConnectAsync(lobby.Id);

        await guest.LeaveAsync();
        await guest.ConnectAsync(lobby.Id);
        await Task.Delay(TimeSpan.FromSeconds(2), Cancellation); // twice the grace the test server gives (Cs2GeoApiFactory)

        var current = (await (await guest.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        Assert.Equal(2, current.Lobby.Members.Count);
        Assert.Empty(host.Received<LobbyDto>("LobbyUpdated"));
    }

    // What the server does with the lobbies it finds after a restart: who was in them before and hasn't
    // connected since is out, and whoever joined later stays.
    [Fact]
    public async Task RemoveDisconnected_OnlyThoseWhoJoinedBeforeAndAreNotConnected()
    {
        var host = await PlayerAsync("Host");
        var latecomer = await PlayerAsync("Latecomer");
        var lobby = await host.CreateLobbyAsync(rounds: 3);
        var restartedAt = DateTime.UtcNow;
        (await latecomer.JoinAsync(lobby.JoinCode)).EnsureSuccessStatusCode();

        using (var scope = factory.Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<ILobbyService>().RemoveDisconnectedAsync(lobby.Id, restartedAt, graceIsOver: _ => true, Cancellation);

        Assert.Equal(HttpStatusCode.NotFound, (await host.GetCurrentAsync()).StatusCode);
        var current = (await (await latecomer.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!;
        Assert.True(Assert.Single(current.Lobby.Members).IsHost);
    }

    // Plays a one-round match to the end and returns its lobby's join code.
    private async Task<string> FinishedMatchAsync(TestPlayer host, TestPlayer guest)
    {
        var match = await host.HostMatchAsync(rounds: 1, guest);
        var joinCode = (await (await host.GetCurrentAsync()).Content.ReadFromJsonAsync<CurrentSessionDto>(Cancellation))!.Lobby.JoinCode;
        (await host.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        (await guest.GuessAsync(match.MatchId, roundNumber: 1)).EnsureSuccessStatusCode();
        await guest.WaitForAsync<MatchSummaryDto>("MatchFinished");
        return joinCode;
    }

    private async Task<TestPlayer> PlayerAsync(string nickname)
    {
        var player = await TestPlayer.CreateAsync(factory, nickname);
        _crowd.Add(player);
        return player;
    }

    private async Task<TestPlayer[]> CreatePlayersAsync(int count)
    {
        var players = await Task.WhenAll(Enumerable.Range(1, count).Select(i => TestPlayer.CreateAsync(factory, $"Player {i}")));
        _crowd.AddRange(players);
        return players;
    }

    // xUnit creates a new instance of this class per test and disposes it afterwards, pass or fail.
    public async ValueTask DisposeAsync()
    {
        foreach (var player in _crowd)
            await player.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
