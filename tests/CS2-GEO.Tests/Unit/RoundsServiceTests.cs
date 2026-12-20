using CS2_GEO.Data.Entities;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Observability;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;
using NSubstitute;

namespace CS2_GEO.Tests.Unit;

public class RoundsServiceTests
{
    private static readonly Map _dust2 = new() { Id = 1, Code = "de_dust2", DisplayName = "Dust II", MinimapUrl = "/maps/dust2.png", SizeUnits = 4500 };
    private static readonly Map _nuke = new() { Id = 2, Code = "de_nuke", DisplayName = "Nuke", MinimapUrl = "/maps/nuke.png", SizeUnits = 7168, FloorCount = 2 };

    [Fact]
    public async Task SubmitGuess_MaxScore_ComesFromTheScoreCalculator()
    {
        var options = new ScoringOptions(MaxScore: 1000);
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = (await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.9, 0.9), TestContext.Current.CancellationToken)).Result!;

        Assert.Equal(1000, result.MaxScore);
    }

    [Fact]
    public async Task SubmitGuess_RecordsTheScoreThePlayerGot()
    {
        var options = new ScoringOptions();
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = (await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.6, 0.5), TestContext.Current.CancellationToken)).Result!;

        metrics.Received(1).GuessScored(GameMode.Singleplayer, result.Score);
    }

    [Fact]
    public async Task SubmitGuess_NoPoint_ScoresZeroAndShowsTheSpotWithoutADistance()
    {
        var options = new ScoringOptions();
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.3, 0.7);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = (await service.SubmitGuessAsync(location.Id, new GuessRequestDto(null, null), TestContext.Current.CancellationToken)).Result!;

        Assert.Equal((0, "Miss"), (result.Score, result.Tier));
        Assert.Equal((0.3, 0.7), (result.ActualX, result.ActualY));
        Assert.Null(result.DistanceUnits);
        Assert.Null(result.GuessFloor);
    }

    [Theory]
    [InlineData(0, 5000, "Perfect")]
    [InlineData(1, 2500, "Good")]
    public async Task SubmitGuess_OnTheWrongFloor_KeepsHalfTheScore(int guessFloor, int score, string tier)
    {
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_nuke, 0.5, 0.5, floor: 0);
        var service = new RoundsService(locations, RealScoring.Calculator(), Substitute.For<IGameActivityMetrics>());

        var result = (await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.5, 0.5, guessFloor), TestContext.Current.CancellationToken)).Result!;

        Assert.Equal((score, tier), (result.Score, result.Tier));
        Assert.Equal((0, guessFloor), (result.ActualFloor, result.GuessFloor));
    }

    // The pin can only be on a floor the map's radar has, or a player could halve their own score with a floor
    // that isn't there, and store it with their guess.
    [Theory]
    [InlineData(1)]
    [InlineData(-1)]
    public async Task SubmitGuess_OnAFloorTheMapDoesNotHave_IsRefused(int floor)
    {
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, RealScoring.Calculator(), metrics);

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.5, 0.5, floor), TestContext.Current.CancellationToken);

        Assert.Equal(new RoundGuessResult(null, RoundGuessError.NoSuchFloor), result);
        Assert.Empty(metrics.ReceivedCalls());
    }

    // A round that ran out of time sends no pin, so whatever floor came with it doesn't matter.
    [Fact]
    public async Task SubmitGuess_NoPoint_IgnoresTheFloor()
    {
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var service = new RoundsService(locations, RealScoring.Calculator(), Substitute.For<IGameActivityMetrics>());

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(null, null, 3), TestContext.Current.CancellationToken);

        Assert.Null(result.Error);
    }

    [Fact]
    public async Task SubmitGuess_UnknownLocation_IsNotFound()
    {
        var service = new RoundsService(new InMemoryLocationRepository(), RealScoring.Calculator(), Substitute.For<IGameActivityMetrics>());

        var result = await service.SubmitGuessAsync(99, new GuessRequestDto(0.5, 0.5), TestContext.Current.CancellationToken);

        Assert.Equal(RoundGuessError.LocationNotFound, result.Error);
    }
}
