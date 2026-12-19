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

    [Fact]
    public async Task SubmitGuess_MaxScore_ComesFromTheScoreCalculator()
    {
        var options = new ScoringOptions(MaxScore: 1000);
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.9, 0.9), TestContext.Current.CancellationToken);

        Assert.Equal(1000, result!.MaxScore);
    }

    [Fact]
    public async Task SubmitGuess_RecordsTheScoreThePlayerGot()
    {
        var options = new ScoringOptions();
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.5, 0.5);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.6, 0.5), TestContext.Current.CancellationToken);

        metrics.Received(1).GuessScored(GameMode.Singleplayer, result!.Score);
    }

    [Fact]
    public async Task SubmitGuess_NoPoint_ScoresZeroAndShowsTheSpotWithoutADistance()
    {
        var options = new ScoringOptions();
        var locations = new InMemoryLocationRepository();
        var location = locations.Add(_dust2, 0.3, 0.7);
        var metrics = Substitute.For<IGameActivityMetrics>();
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)), metrics);

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(null, null), TestContext.Current.CancellationToken);

        Assert.Equal((0, "Miss"), (result!.Score, result.Tier));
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
        var location = locations.Add(_dust2, 0.5, 0.5, floor: 0);
        var service = new RoundsService(locations, RealScoring.Calculator(), Substitute.For<IGameActivityMetrics>());

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.5, 0.5, guessFloor), TestContext.Current.CancellationToken);

        Assert.Equal((score, tier), (result!.Score, result.Tier));
        Assert.Equal((0, guessFloor), (result.ActualFloor, result.GuessFloor));
    }
}
