using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Observability;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

// GamesService with a fake repository instead of the database. The scorer and the calculator
// are the real ones: they're fast and deterministic, so replacing them would only tie the
// tests to how the service calls them.
public class GamesServiceTests
{
    private static readonly Map _dust2 = new() { Id = 1, Code = "de_dust2", DisplayName = "Dust II", MinimapUrl = "/maps/dust2.png", SizeUnits = 4500 };
    private static readonly Map _mirage = new() { Id = 2, Code = "de_mirage", DisplayName = "Mirage", MinimapUrl = "/maps/mirage.png", SizeUnits = 5000 };

    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private readonly InMemoryLocationRepository _locations = new();
    private readonly IGameActivityMetrics _metrics = Substitute.For<IGameActivityMetrics>();
    private readonly IScoreCalculator _calculator = RealScoring.Calculator();
    private readonly GamesService _service;

    public GamesServiceTests()
    {
        _service = new GamesService(_locations, new RoundLocationPicker(_locations), new GameScorer(_calculator), _calculator, _metrics);
    }

    // The request's token has to reach the repository: if the service dropped it, a closed tab
    // would no longer stop the database query it started.
    [Fact]
    public async Task CreateNewGame_PassesTheRequestsCancellationTokenToTheRepository()
    {
        var locations = Substitute.For<ILocationRepository>();
        locations.GetRandomAsync(Arg.Any<string?>(), Arg.Any<int>(), Arg.Any<CancellationToken>())
            .Returns(Task.FromResult(new List<Location>()));
        var service = new GamesService(locations, new RoundLocationPicker(locations), new GameScorer(_calculator), _calculator, _metrics);
        using var request = new CancellationTokenSource();

        await service.CreateNewGameAsync(["de_dust2"], 5, request.Token);

        await locations.Received(1).GetRandomAsync("de_dust2", 5, request.Token);
    }

    [Fact]
    public async Task CreateNewGame_CountsOneSingleplayerGameHoweverManyRounds()
    {
        _locations.Add(_dust2, 0.1, 0.1);
        _locations.Add(_dust2, 0.9, 0.9);

        await _service.CreateNewGameAsync(["de_dust2"], 2, Cancellation);

        _metrics.Received(1).GameStarted(GameMode.Singleplayer);
    }

    // A refused request is not a game: counting it would make the dashboard show players where there are none.
    [Fact]
    public async Task CreateNewGame_NoLocations_CountsNoGame()
    {
        await _service.CreateNewGameAsync([], 5, Cancellation);

        _metrics.DidNotReceive().GameStarted(Arg.Any<GameMode>());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-3)]
    public async Task CreateNewGame_LessThanOneRound_ReturnsTooFewRounds(int rounds)
    {
        _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.CreateNewGameAsync(["de_dust2"], rounds, Cancellation);

        Assert.Equal(NewGameError.TooFewRounds, result.Error);
    }

    [Fact]
    public async Task CreateNewGame_ForOneMap_OnlyUsesThatMapsLocations()
    {
        _locations.Add(_dust2, 0.1, 0.1);
        _locations.Add(_mirage, 0.2, 0.2);
        _locations.Add(_dust2, 0.3, 0.3);

        var result = await _service.CreateNewGameAsync(["de_dust2"], 5, Cancellation);

        Assert.Null(result.Error);
        Assert.Equal(["de_dust2"], result.Game!.MapCodes);
        Assert.All(result.Game.Rounds, r => Assert.Equal("de_dust2", r.MapCode));
        Assert.Equal(2, result.Game.Rounds.Count);
    }

    [Fact]
    public async Task CreateNewGame_ForTwoMaps_UsesBothAndNoLocationTwice()
    {
        var inferno = new Map { Id = 3, Code = "de_inferno", DisplayName = "Inferno", MinimapUrl = "/maps/inferno.png", SizeUnits = 5000 };
        _locations.Add(_dust2, 0.1, 0.1);
        _locations.Add(_mirage, 0.2, 0.2);
        _locations.Add(inferno, 0.3, 0.3);
        _locations.Add(_dust2, 0.4, 0.4);
        _locations.Add(_mirage, 0.5, 0.5);

        var result = await _service.CreateNewGameAsync(["de_dust2", "de_mirage"], 4, Cancellation);

        var rounds = result.Game!.Rounds;
        Assert.Equal(4, rounds.Count);
        Assert.Equal(4, rounds.Select(r => r.LocationId).Distinct().Count());
        Assert.Equal(["de_dust2", "de_mirage"], rounds.Select(r => r.MapCode).Distinct().Order());
        Assert.Equal(["de_dust2", "de_mirage"], result.Game.MapCodes);
    }

    [Fact]
    public async Task CreateNewGame_SameMapTwice_CountsAsOnePick()
    {
        _locations.Add(_dust2, 0.1, 0.1);

        var result = await _service.CreateNewGameAsync(["de_dust2", "de_dust2"], 5, Cancellation);

        Assert.Equal(["de_dust2"], result.Game!.MapCodes);
        Assert.Single(result.Game.Rounds);
    }

    [Fact]
    public async Task CreateNewGame_NoMapsPicked_UsesEveryMap()
    {
        _locations.Add(_dust2, 0.1, 0.1);
        _locations.Add(_mirage, 0.2, 0.2);

        var result = await _service.CreateNewGameAsync([], 5, Cancellation);

        Assert.Empty(result.Game!.MapCodes);
        Assert.Equal(["de_dust2", "de_mirage"], result.Game.Rounds.Select(r => r.MapCode));
    }

    [Fact]
    public async Task CreateNewGame_UnknownMap_ReturnsUnplayableMapsNamingIt()
    {
        _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.CreateNewGameAsync(["de_dust2", "de_nowhere"], 5, Cancellation);

        Assert.Equal(NewGameError.UnplayableMaps, result.Error);
        Assert.Equal(["de_nowhere"], result.UnplayableMaps);
        _metrics.DidNotReceive().GameStarted(Arg.Any<GameMode>());
    }

    [Fact]
    public async Task CreateNewGame_MapWithoutLocations_ReturnsUnplayableMaps()
    {
        _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.CreateNewGameAsync(["de_mirage"], 5, Cancellation);

        Assert.Equal(NewGameError.UnplayableMaps, result.Error);
        Assert.Equal(["de_mirage"], result.UnplayableMaps);
    }

    [Fact]
    public async Task BuildSummary_NoGuesses_ReturnsNoGuesses()
    {
        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto([]), Cancellation);

        Assert.Equal(SummaryError.NoGuesses, result.Error);
    }

    // Guessing the same location twice would let a player count one good round twice.
    [Fact]
    public async Task BuildSummary_SameLocationTwice_ReturnsDuplicateGuess()
    {
        var location = _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(location.Id, 0.5, 0.5), new RoundGuessDto(location.Id, 0.4, 0.4)]), Cancellation);

        Assert.Equal(SummaryError.DuplicateGuess, result.Error);
    }

    [Fact]
    public async Task BuildSummary_OnlyOneCoordinate_ReturnsIncompleteGuess()
    {
        var location = _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(location.Id, 0.5, null)]), Cancellation);

        Assert.Equal(SummaryError.IncompleteGuess, result.Error);
    }

    [Fact]
    public async Task BuildSummary_RoundWithNoGuess_ScoresZeroWithoutAGuessOrDistance()
    {
        var timedOut = _locations.Add(_dust2, 0.2, 0.3);
        var hit = _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(timedOut.Id, null, null), new RoundGuessDto(hit.Id, 0.5, 0.5)]), Cancellation);

        var summary = result.Summary!;
        var noGuess = summary.Rounds.Single(r => r.RoundNumber == 1);
        Assert.Equal(5000, summary.TotalScore);
        Assert.Equal((0, "Miss"), (noGuess.Score, noGuess.Tier));
        Assert.Equal((0.2, 0.3), (noGuess.ActualX, noGuess.ActualY));
        Assert.Null(noGuess.GuessX);
        Assert.Null(noGuess.GuessY);
        Assert.Null(noGuess.DistanceUnits);
    }

    [Fact]
    public async Task BuildSummary_UnknownLocation_ReportsWhichOne()
    {
        var location = _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(location.Id, 0.5, 0.5), new RoundGuessDto(99, 0.5, 0.5)]), Cancellation);

        Assert.Equal(SummaryError.LocationNotFound, result.Error);
        Assert.Equal(99, result.MissingLocationId);
    }

    [Fact]
    public async Task BuildSummary_OnePerfectAndOneMissedGuess_AddsUpTheScores()
    {
        var hit = _locations.Add(_dust2, 0.5, 0.5);
        var missed = _locations.Add(_dust2, 0.1, 0.1);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(missed.Id, 0.9, 0.9), new RoundGuessDto(hit.Id, 0.5, 0.5)]), Cancellation);

        var summary = result.Summary!;
        Assert.Equal(5000, summary.TotalScore);
        Assert.Equal(10000, summary.MaxPossibleScore);
        Assert.Equal(2500, summary.AverageScore);
        // Best round first, still numbered in the order it was played.
        Assert.Equal([2, 1], summary.Rounds.Select(r => r.RoundNumber));
        Assert.Equal(["Perfect", "Miss"], summary.Rounds.Select(r => r.Tier));
    }

    // Distances are computed on the 0-1 minimap, but players see game units, which differ per map.
    [Fact]
    public async Task BuildSummary_Distance_IsInTheMapsOwnUnits()
    {
        var onDust2 = _locations.Add(_dust2, 0.5, 0.5);
        var onMirage = _locations.Add(_mirage, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(onDust2.Id, 0.6, 0.5), new RoundGuessDto(onMirage.Id, 0.6, 0.5)]), Cancellation);

        var distances = result.Summary!.Rounds.Select(r => r.DistanceUnits!.Value).Order().ToList();
        Assert.Equal(450, distances[0], precision: 6); // 0.1 of Dust II's 4500 units
        Assert.Equal(500, distances[1], precision: 6); // 0.1 of Mirage's 5000 units
    }

    [Fact]
    public async Task BuildSummary_EachRound_HasItsOwnPointsAndMap()
    {
        var missed = _locations.Add(_dust2, 0.1, 0.2);
        var hit = _locations.Add(_mirage, 0.5, 0.6);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(missed.Id, 0.9, 0.8), new RoundGuessDto(hit.Id, 0.505, 0.6)]), Cancellation);

        var rounds = result.Summary!.Rounds;
        Assert.Equal([2, 1], rounds.Select(r => r.RoundNumber));
        Assert.Equal([(0.505, 0.6), (0.9, 0.8)], rounds.Select(r => (r.GuessX!.Value, r.GuessY!.Value)));
        Assert.Equal([(0.5, 0.6), (0.1, 0.2)], rounds.Select(r => (r.ActualX, r.ActualY)));
        Assert.Equal(["de_mirage", "de_dust2"], rounds.Select(r => r.MapCode));
        Assert.Equal(["/maps/mirage.png", "/maps/dust2.png"], rounds.Select(r => r.MinimapUrl));
    }

    [Fact]
    public async Task BuildSummary_GuessOnTheWrongFloor_KeepsHalfTheScoreAndSaysWhichFloors()
    {
        var upper = _locations.Add(_dust2, 0.5, 0.5, floor: 0);
        var lower = _locations.Add(_dust2, 0.5, 0.5, floor: 1);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(upper.Id, 0.5, 0.5, Floor: 0), new RoundGuessDto(lower.Id, 0.5, 0.5, Floor: 0)]), Cancellation);

        var rounds = result.Summary!.Rounds;
        Assert.Equal([(1, 5000), (2, 2500)], rounds.Select(r => (r.RoundNumber, r.Score)));
        Assert.Equal([(0, 0), (0, 1)], rounds.Select(r => (r.GuessFloor!.Value, r.ActualFloor)));
    }

    [Fact]
    public async Task BuildSummary_GuessOnAFloorTheMapDoesNotHave_IsRefused()
    {
        var location = _locations.Add(_dust2, 0.5, 0.5);

        var result = await _service.BuildSummaryAsync(new GameSummaryRequestDto(
            [new RoundGuessDto(location.Id, 0.5, 0.5, Floor: 1)]), Cancellation);

        Assert.Equal(SummaryError.NoSuchFloor, result.Error);
    }
}
