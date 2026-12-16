using CS2_GEO.Data.Entities;

namespace CS2_GEO.Data.Repositories;

public record MapDraw(List<Location> Locations, List<string> UnplayableMaps);

public static class LocationRepositoryExtensions
{
    public static async Task<MapDraw> DrawAcrossMapsAsync(
        this ILocationRepository locations,
        IReadOnlyCollection<string> mapCodes,
        int rounds,
        CancellationToken cancellationToken)
    {
        var codes = mapCodes.Distinct().ToList();
        if (codes.Count == 0)
            return new MapDraw(await locations.GetRandomAsync(null, rounds, cancellationToken), []);

        var pools = new Dictionary<string, Queue<Location>>();
        foreach (var code in codes)
            pools[code] = new Queue<Location>(await locations.GetRandomAsync(code, rounds, cancellationToken));

        var unplayable = codes.Where(code => pools[code].Count == 0).ToList();
        if (unplayable.Count > 0)
            return new MapDraw([], unplayable);

        return new MapDraw(DrawFromRandomMaps(pools.Values, rounds), []);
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
}
