using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Game;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using Microsoft.Extensions.Options;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// PlayerStatsService only joins the player, the two stats queries and the calculator. The queries are
// stubbed, since their SQL is tested in PlayersApiTests; the calculator is the real one.
public class PlayerStatsServiceTests
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryPlayerStore _players = new();
    private readonly IPlayerStatsRepository _stats = Substitute.For<IPlayerStatsRepository>();
    private readonly ScoringOptions _scoring = new(MaxScore: 4321);

    // NSubstitute can't invent a List<T>, so an unconfigured call would hand the calculator null.
    public PlayerStatsServiceTests()
    {
        _stats.GetFinishedMatchResultsAsync(default, default).ReturnsForAnyArgs([]);
        _stats.GetMapGuessTotalsAsync(default, default, default).ReturnsForAnyArgs([]);
    }

    private PlayerStatsService CreateService() => new(_players, _stats, new PlayerStatsCalculator(), _scoring);

    private async Task<Player> AddPlayerAsync()
    {
        var player = new Player { Nickname = "Ieva" };
        var sessions = new SessionService(_players, new SessionTokenService(), Options.Create(new PlayerSessionOptions()), new ManualTimeProvider());
        await sessions.IssueAsync(player, Cancellation);
        return player;
    }

    [Fact]
    public async Task Get_UnknownPlayer_ReturnsNull()
    {
        Assert.Null(await CreateService().GetAsync(404, Cancellation));
        await _stats.DidNotReceiveWithAnyArgs().GetFinishedMatchResultsAsync(default, TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task Get_KnownPlayer_CombinesBothQueries()
    {
        var player = await AddPlayerAsync();
        _stats.GetFinishedMatchResultsAsync(player.Id, Arg.Any<CancellationToken>())
            .Returns([new PlayerMatchResult(1, DateTime.UtcNow, 8000, 1, 2)]);
        _stats.GetMapGuessTotalsAsync(player.Id, Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns([new PlayerMapGuessTotals("de_mirage", "Mirage", 2, 8000, 4321, 50, 1)]);

        var stats = (await CreateService().GetAsync(player.Id, Cancellation))!;

        Assert.Equal("Ieva", stats.Nickname);
        Assert.Equal(1, stats.MatchesPlayed);
        Assert.Equal(2, stats.RoundsPlayed);
        Assert.Equal("de_mirage", Assert.Single(stats.Maps).MapCode);
    }

    // "Perfect" follows the scoring settings, so a different maximum score doesn't silently break the count.
    [Fact]
    public async Task Get_PerfectRounds_UseTheConfiguredMaximumScore()
    {
        var player = await AddPlayerAsync();

        await CreateService().GetAsync(player.Id, Cancellation);

        await _stats.Received(1).GetMapGuessTotalsAsync(player.Id, 4321, Arg.Any<CancellationToken>());
    }
}
