using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Hubs;
using CS2_GEO.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// When a dropped connection counts as leaving, second by second. The clock is fake and only moves when a test
// moves it; the lobby is a plain object, and "offline" is what the real ConnectionRegistry says.
public sealed class LobbyDeparturesTests : IDisposable
{
    private const int LobbyId = 1;
    private const int Alice = 1;
    private const int Bob = 2;
    private const int Carl = 3;
    private const int Dave = 4;

    private static readonly TimeSpan _timeout = TimeSpan.FromSeconds(5);

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly TimerSignallingClock _time = new();
    private readonly ConnectionRegistry _connections = new();
    private readonly LobbyOptions _options = new()
    {
        ReconnectGrace = TimeSpan.FromSeconds(5),
        RestartGrace = TimeSpan.FromSeconds(45),
        FirstConnectGrace = TimeSpan.FromSeconds(15),
        AbandonedMatchGrace = TimeSpan.FromSeconds(30),
    };
    private readonly ILobbyRepository _lobbies = Substitute.For<ILobbyRepository>();
    private readonly Lobby _lobby;
    private readonly ServiceProvider _services;
    private readonly LobbyDepartures _departures;

    public LobbyDeparturesTests()
    {
        _lobby = new Lobby { Id = LobbyId, JoinCode = "K7Q2XM", HostPlayerId = Bob, Members = [Member(Alice), Member(Bob), Member(Carl)] };
        _lobbies.GetByIdAsync(LobbyId, Arg.Any<CancellationToken>()).Returns(_lobby);
        _lobbies.GetIdByJoinCodeAsync(_lobby.JoinCode, Arg.Any<CancellationToken>()).Returns(LobbyId);
        _lobbies.GetByJoinCodeAsync(_lobby.JoinCode, Arg.Any<CancellationToken>()).Returns(_lobby);
        _lobbies.AddMemberAsync(LobbyId, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                _lobby.Members.Add(Member(call.ArgAt<int>(1)));
                return Task.CompletedTask;
            });
        _lobbies.GetWaitingIdsAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>()).Returns([LobbyId]);
        _lobbies.GetInProgressIdsAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>())
            .Returns(_ => _lobby.Status == LobbyStatus.InProgress ? [LobbyId] : []);
        _lobbies.CloseWithoutResultsAsync(_lobby, Arg.Any<CancellationToken>())
            .Returns(_ =>
            {
                _lobby.Status = LobbyStatus.Finished;
                _lobby.Members.Clear();
                return Task.CompletedTask;
            });
        _lobbies.RemoveMembersAsync(_lobby, Arg.Any<IReadOnlyCollection<LobbyMembership>>(), Arg.Any<CancellationToken>())
            .Returns(call =>
            {
                _lobby.Members.RemoveAll(call.Arg<IReadOnlyCollection<LobbyMembership>>().Contains);
                return Task.CompletedTask;
            });

        _services = new ServiceCollection()
            .AddSingleton(_lobbies)
            .AddSingleton<ILobbyPresence>(_connections)
            .AddSingleton<ILobbyGate, LobbyGate>()
            .AddSingleton(Substitute.For<ILobbyNotifier>())
            .AddSingleton<ILobbyDepartures>(_ => _departures)
            .AddScoped<ILobbyService, LobbyService>()
            .BuildServiceProvider();
        _departures = new LobbyDepartures(
            _services.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(_options),
            Substitute.For<IHostApplicationLifetime>(),
            _time,
            NullLogger<LobbyDepartures>.Instance);
    }

    [Fact]
    public async Task Disconnect_StaysUntilTheGraceIsOver()
    {
        ConnectEveryone();

        Disconnect(Alice);
        Advance(seconds: 4.9);
        Assert.Equal([Alice, Bob, Carl], MemberIds);

        Advance(seconds: 0.1);
        await WaitForMembersAsync(Bob, Carl);
    }

    // The bug this guards against: Alice's wait running out removed everyone who was offline at that moment, so
    // a host who was just reloading the page lost both the lobby and the host role.
    [Fact]
    public async Task Disconnect_SomeoneElseReloadingWhenItRunsOut_OnlyTheOneWhoLeftIsRemoved()
    {
        ConnectEveryone();

        Disconnect(Alice);
        Advance(seconds: 4.8);
        Disconnect(Bob);
        Advance(seconds: 0.3);
        Connect(Bob);
        Advance(seconds: 60);

        await WaitForMembersAsync(Bob, Carl);
        Assert.Equal(Bob, _lobby.HostPlayerId);
    }

    // Two reloads in a row: the first one's wait must not end the second one early.
    [Fact]
    public async Task Disconnect_AgainAfterReconnecting_GetsTheFullGraceAgain()
    {
        ConnectEveryone();

        Disconnect(Bob);
        Advance(seconds: 1);
        Connect(Bob);
        Advance(seconds: 3.8);
        Disconnect(Bob);

        Advance(seconds: 4.9); // well past the end of the first wait
        Assert.Contains(Bob, MemberIds);

        Advance(seconds: 0.1);
        await WaitForMembersAsync(Alice, Carl);
    }

    // The bug this guards against: only a dropped connection started a wait, so a player who joined and never
    // connected stayed in the lobby for good, never ready, and the host could never start.
    [Fact]
    public async Task Join_NeverConnects_IsRemovedOnceTheFirstConnectGraceIsOver()
    {
        ConnectEveryone();

        await JoinAsync(Dave);
        Advance(seconds: 14.9);
        Assert.Equal([Alice, Bob, Carl, Dave], MemberIds);

        Advance(seconds: 0.1);
        await WaitForMembersAsync(Alice, Bob, Carl);
    }

    [Fact]
    public async Task Join_ConnectsInTime_StaysAfterTheFirstConnectGrace()
    {
        ConnectEveryone();

        await JoinAsync(Dave);
        Advance(seconds: 14);
        Connect(Dave);
        Advance(seconds: 1);

        await WaitForRemovalCheckAsync();
        Assert.Contains(Dave, MemberIds);
    }

    [Fact]
    public async Task Restart_RemovesThoseWhoNeverCameBackButNotSomeoneReloading()
    {
        await _departures.StartAsync(Cancellation);
        await _time.TimerCreated.WaitAsync(_timeout, Cancellation); // the service starts its wait on another thread
        Connect(Bob);
        Connect(Carl);

        Advance(seconds: 44.8);
        Disconnect(Bob);
        Advance(seconds: 0.2);
        await WaitForMembersAsync(Bob, Carl);

        Connect(Bob);
        Advance(seconds: 60);
        Assert.Equal([Bob, Carl], MemberIds);
    }

    // The time counts from the last player to go, not the first.
    [Fact]
    public async Task MatchRunning_EveryoneLeaves_ClosesOnceTheLastOneHasBeenGoneForTheGrace()
    {
        _lobby.Status = LobbyStatus.InProgress;
        ConnectEveryone();

        Disconnect(Alice);
        Disconnect(Bob);
        Advance(seconds: 20);
        Disconnect(Carl);
        Advance(seconds: 29.9);
        await WaitForRemovalCheckAsync();
        Assert.Equal(LobbyStatus.InProgress, _lobby.Status);
        Assert.Equal([Alice, Bob, Carl], MemberIds);

        Advance(seconds: 0.1);
        await WaitForMembersAsync();
        Assert.Equal(LobbyStatus.Finished, _lobby.Status);
    }

    [Fact]
    public async Task MatchRunning_SomeoneComesBackInTime_KeepsGoing()
    {
        _lobby.Status = LobbyStatus.InProgress;
        ConnectEveryone();

        Disconnect(Alice);
        Disconnect(Bob);
        Disconnect(Carl);
        Advance(seconds: 29);
        await WaitForRemovalCheckAsync();
        Connect(Bob);
        _lobbies.ClearReceivedCalls();
        Advance(seconds: 1);

        await WaitForRemovalCheckAsync();
        Assert.Equal(LobbyStatus.InProgress, _lobby.Status);
        Assert.Equal([Alice, Bob, Carl], MemberIds);
    }

    [Fact]
    public async Task Restart_MatchNobodyCameBackTo_Closes()
    {
        _lobby.Status = LobbyStatus.InProgress;
        await _departures.StartAsync(Cancellation);
        await _time.TimerCreated.WaitAsync(_timeout, Cancellation);

        Advance(seconds: 45);

        await WaitForMembersAsync();
        Assert.Equal(LobbyStatus.Finished, _lobby.Status);
    }

    // Nobody awaits the wait, so a database error in it has to end there, and the next disconnect still works.
    [Fact]
    public async Task Disconnect_RemovalFails_LaterDisconnectsStillCount()
    {
        ConnectEveryone();
        _lobbies.GetByIdAsync(LobbyId, Arg.Any<CancellationToken>())
            .Returns(_ => throw new InvalidOperationException("The database is down"), _ => _lobby);

        Disconnect(Alice);
        Advance(seconds: 5);
        Disconnect(Carl);
        Advance(seconds: 5);

        await WaitForMembersAsync(Alice, Bob);
    }

    private List<int> MemberIds => _lobby.Members.Select(m => m.PlayerId).ToList();

    private LobbyMembership Member(int playerId) => new()
    {
        Id = playerId,
        PlayerId = playerId,
        Player = new Player { Id = playerId, Nickname = $"Player {playerId}" },
        JoinedAt = _time.GetUtcNow().UtcDateTime.AddMinutes(-10 + playerId),
    };

    private void ConnectEveryone()
    {
        Connect(Alice);
        Connect(Bob);
        Connect(Carl);
    }

    private void Connect(int playerId) => _connections.Add($"connection-{playerId}", LobbyId, playerId);

    // The same two steps as MultiplayerHub.OnDisconnectedAsync.
    private void Disconnect(int playerId)
    {
        _connections.Remove($"connection-{playerId}");
        _departures.PlayerDisconnected(LobbyId, playerId);
    }

    private async Task JoinAsync(int playerId)
    {
        using var scope = _services.CreateScope();
        var result = await scope.ServiceProvider.GetRequiredService<ILobbyService>().JoinAsync(_lobby.JoinCode, playerId, Cancellation);
        Assert.Null(result.Error);
    }

    private void Advance(double seconds) => _time.Advance(TimeSpan.FromSeconds(seconds));

    // The removal may finish on another thread, a moment after the clock has moved.
    private async Task WaitForMembersAsync(params int[] expected)
    {
        var deadline = DateTime.UtcNow + _timeout;
        while (!MemberIds.SequenceEqual(expected) && DateTime.UtcNow < deadline)
            await Task.Delay(10, Cancellation);

        Assert.Equal(expected, MemberIds);
    }

    // When nobody is removed nothing changes, so wait for the check itself: it reads the lobby and holds the
    // lobby's lock until it is done.
    private async Task WaitForRemovalCheckAsync()
    {
        var deadline = DateTime.UtcNow + _timeout;
        while (!ReadTheLobby() && DateTime.UtcNow < deadline)
            await Task.Delay(10, Cancellation);

        Assert.True(ReadTheLobby());
        using var _ = await _services.GetRequiredService<ILobbyGate>().AcquireAsync(LobbyId, Cancellation);
    }

    private bool ReadTheLobby() =>
        _lobbies.ReceivedCalls().Any(call => call.GetMethodInfo().Name == nameof(ILobbyRepository.GetByIdAsync));

    public void Dispose()
    {
        _departures.Dispose();
        _services.Dispose();
    }

    /// <summary>A fake clock that also tells when the first timer has been set on it.</summary>
    private sealed class TimerSignallingClock() : FakeTimeProvider(new DateTimeOffset(2026, 1, 1, 12, 0, 0, TimeSpan.Zero))
    {
        private readonly TaskCompletionSource _created = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Task TimerCreated => _created.Task;

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            var timer = base.CreateTimer(callback, state, dueTime, period);
            _created.TrySetResult();
            return timer;
        }
    }
}
