using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Observability;

namespace CS2_GEO.Services;

public class GamesService(ILocationRepository locations, IGameScorer scorer, IScoreCalculator calculator, IGameActivityMetrics metrics) : IGamesService
{
    public async Task<NewGameResult> CreateNewGameAsync(string? map, int rounds, CancellationToken cancellationToken)
    {
        if (rounds < 1)
            return new NewGameResult(null, NewGameError.TooFewRounds);

        var picked = await locations.GetRandomAsync(map, rounds, cancellationToken);

        if (picked.Count == 0)
            return new NewGameResult(null, NewGameError.NoLocationsFound);

        metrics.GameStarted(GameMode.Singleplayer);
        return new NewGameResult(new GameDto(map, picked.Select(l => l.ToRoundDto()).ToList()), null);
    }

    public async Task<SummaryResult> BuildSummaryAsync(GameSummaryRequestDto request, CancellationToken cancellationToken)
    {
        if (request.Guesses.Count == 0)
            return new SummaryResult(null, SummaryError.NoGuesses);

        var locationIds = request.Guesses.Select(g => g.LocationId).ToList();
        if (locationIds.Distinct().Count() != locationIds.Count)
            return new SummaryResult(null, SummaryError.DuplicateGuess);

        // One query for all locations, then O(1) lookups while iterating.
        var found = await locations.GetByIdsAsync(locationIds, cancellationToken);

        var missingLocationId = locationIds
            .Where(id => !found.ContainsKey(id))
            .Select(id => (int?)id)
            .FirstOrDefault();
        if (missingLocationId is not null)
            return new SummaryResult(null, SummaryError.LocationNotFound, missingLocationId);

        var guesses = request.Guesses
            .Select(g => new RoundGuess(g.LocationId, new Point(g.X, g.Y), found[g.LocationId].ToPoint()))
            .ToList();

        var guessesByLocation = guesses.ToDictionary(g => g.LocationId);
        var rounds = scorer.ScoreRounds(guesses);

        var summaryRounds = rounds
            .Select(r =>
            {
                var location = found[r.LocationId];
                var guess = guessesByLocation[r.LocationId];
                return new RoundSummaryDto(
                    RoundNumber: r.RoundNumber,
                    ImageUrl: location.ImageUrl,
                    DistanceUnits: location.ToMapUnits(r.Result.Distance),
                    Score: r.Result.Score,
                    Tier: r.Result.Tier.ToString(),
                    GuessX: guess.Guess.X,
                    GuessY: guess.Guess.Y,
                    ActualX: guess.Actual.X,
                    ActualY: guess.Actual.Y,
                    MapCode: location.Map.Code,
                    MinimapUrl: location.Map.MinimapUrl);
            })
            .ToList();

        var summary = new GameSummaryDto(
            TotalScore: rounds.Sum(r => r.Result.Score),
            MaxPossibleScore: rounds.Count * calculator.MaxScore,
            AverageScore: rounds.Average(r => r.Result.Score),
            Rounds: summaryRounds);

        return new SummaryResult(summary, null);
    }
}
