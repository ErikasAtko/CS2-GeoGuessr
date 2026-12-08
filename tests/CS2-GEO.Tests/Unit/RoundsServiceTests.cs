using CS2_GEO.Data.Entities;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Services;
using CS2_GEO.Tests.Unit.Fakes;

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
        var service = new RoundsService(locations, new ExponentialScoreCalculator(options, new ThresholdScoreTierClassifier(options)));

        var result = await service.SubmitGuessAsync(location.Id, new GuessRequestDto(0.9, 0.9), TestContext.Current.CancellationToken);

        Assert.Equal(1000, result!.MaxScore);
    }
}
