using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;
using CS2_GEO.Observability;

namespace CS2_GEO.Services;

public class GamesService(ILocationRepository locations, IGameScorer scorer, IScoreCalculator calculator, IGameActivityMetrics metrics) : IGamesService
{
    public async Task<NewGameResult> CreateNewGameAsync(IReadOnlyCollection<string> mapCodes, int rounds, CancellationToken cancellationToken)
    {
        if (rounds < 1)
            return new NewGameResult(null, NewGameError.TooFewRounds);

        var codes = mapCodes.Distinct().ToList();
        List<Location> picked;
        if (codes.Count == 0)
        {
            picked = await locations.GetRandomAsync(null, rounds, cancellationToken);
        }
        else
        {
            var pools = new Dictionary<string, Queue<Location>>();
            foreach (var code in codes)
                pools[code] = new Queue<Location>(await locations.GetRandomAsync(code, rounds, cancellationToken));

            var unplayable = codes.Where(code => pools[code].Count == 0).ToList();
            if (unplayable.Count > 0)
                return new NewGameResult(null, NewGameError.UnplayableMaps, unplayable);

            picked = DrawFromRandomMaps(pools.Values, rounds);
        }

        if (picked.Count == 0)
            return new NewGameResult(null, NewGameError.NoLocationsFound);

        metrics.GameStarted(GameMode.Singleplayer);
        return new NewGameResult(new GameDto(codes, picked.Select(l => l.ToRoundDto()).ToList()), null);
    }

    private static List<Location> DrawFromRandomMaps(IEnumerable<Queue<Location>> pools, int rounds)
    {
        var open = pools.ToList();
        var drawn = new List<Location>();
        while (drawn.Count < rounds && open.Count > 0)
        {
            var pool = open[Random.Shared.Next(open.Count)];
            drawn.Add(pool.Dequeue());
            if (pool.Count == 0)
                open.Remove(pool);
        }
        return drawn;
    }

    public async Task<SummaryResult> BuildSummaryAsync(GameSummaryRequestDto request, CancellationToken cancellationToken)
    {
        if (request.Guesses.Count == 0)
            return new SummaryResult(null, SummaryError.NoGuesses);

        var locationIds = request.Guesses.Select(g => g.LocationId).ToList();
        if (locationIds.Distinct().Count() != locationIds.Count)
            return new SummaryResult(null, SummaryError.DuplicateGuess);

        if (request.Guesses.Any(g => g.HasHalfAPoint()))
            return new SummaryResult(null, SummaryError.IncompleteGuess);

        // One query for all locations, then O(1) lookups while iterating.
        var found = await locations.GetByIdsAsync(locationIds, cancellationToken);

        var missingLocationId = locationIds
            .Where(id => !found.ContainsKey(id))
            .Select(id => (int?)id)
            .FirstOrDefault();
        if (missingLocationId is not null)
            return new SummaryResult(null, SummaryError.LocationNotFound, missingLocationId);

        var guesses = request.Guesses
            .Select(g => new RoundGuess(g.LocationId, g.ToPoint(), found[g.LocationId].ToPoint()))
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
                    DistanceUnits: location.DistanceUnitsOf(r.Result),
                    Score: r.Result.Score,
                    Tier: r.Result.Tier.ToString(),
                    GuessX: guess.Guess?.X,
                    GuessY: guess.Guess?.Y,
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
