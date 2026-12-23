using System.Text.Json;
using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data;

/// <summary>
/// Brings the maps and locations in the database in line with the seed file, on every start. A map the database
/// doesn't have yet is added with its locations, and so is a new location on a map it already has; a map or location
/// whose details changed in the file is updated in place. Nothing is ever deleted, and players, accounts, matches and
/// guesses are never touched, so a server that already has players picks up new content without losing anything.
/// <para>
/// A map is recognized by its code and a location by its image, so renaming either adds a new one instead.
/// </para>
/// </summary>
public static class DatabaseSeeder
{
    public static async Task<SeedResult> SeedAsync(GameDbContext db, string path, CancellationToken cancellationToken)
    {
        var seedMaps = await ReadAsync(path, cancellationToken);
        var storedMaps = await db.Maps.Include(m => m.Locations).ToDictionaryAsync(m => m.Code, cancellationToken);

        int mapsAdded = 0, locationsAdded = 0, mapsUpdated = 0, locationsUpdated = 0;
        foreach (var seedMap in seedMaps)
        {
            if (!storedMaps.TryGetValue(seedMap.Code, out var map))
            {
                db.Maps.Add(seedMap);
                mapsAdded++;
                locationsAdded += seedMap.Locations.Count;
                continue;
            }

            if (UpdateDetails(map, seedMap))
                mapsUpdated++;

            var storedLocations = map.Locations.DistinctBy(l => l.ImageUrl).ToDictionary(l => l.ImageUrl);
            foreach (var seedLocation in seedMap.Locations)
            {
                if (!storedLocations.TryGetValue(seedLocation.ImageUrl, out var location))
                {
                    map.Locations.Add(seedLocation);
                    locationsAdded++;
                }
                else if (UpdateDetails(location, seedLocation))
                {
                    locationsUpdated++;
                }
            }
        }

        // One transaction: a start that fails half way leaves the content as it was.
        await db.SaveChangesAsync(cancellationToken);
        return new SeedResult(mapsAdded, locationsAdded, mapsUpdated, locationsUpdated);
    }

    private static async Task<List<Map>> ReadAsync(string path, CancellationToken cancellationToken)
    {
        await using var stream = File.OpenRead(path);
        var seed = await JsonSerializer.DeserializeAsync<SeedData>(
            stream, new JsonSerializerOptions(JsonSerializerDefaults.Web), cancellationToken);

        if (seed?.Maps is null || seed.Maps.Count == 0)
            throw new InvalidDataException("Seed file contains no maps");

        // Codes and images are how the next start recognizes what it already has, so each may appear only once.
        var repeatedCode = seed.Maps.GroupBy(m => m.Code).FirstOrDefault(g => g.Count() > 1)?.Key;
        if (repeatedCode is not null)
            throw new InvalidDataException($"Seed file has the map {repeatedCode} more than once");

        var repeatedImage = seed.Maps.SelectMany(m => m.Locations).GroupBy(l => l.ImageUrl).FirstOrDefault(g => g.Count() > 1)?.Key;
        if (repeatedImage is not null)
            throw new InvalidDataException($"Seed file has the location {repeatedImage} more than once");

        return seed.Maps;
    }

    private static bool UpdateDetails(Map stored, Map seed)
    {
        if (stored.DisplayName == seed.DisplayName && stored.MinimapUrl == seed.MinimapUrl && stored.SizeUnits.Equals(seed.SizeUnits))
            return false;

        stored.DisplayName = seed.DisplayName;
        stored.MinimapUrl = seed.MinimapUrl;
        stored.SizeUnits = seed.SizeUnits;
        return true;
    }

    private static bool UpdateDetails(Location stored, Location seed)
    {
        if (stored.X.Equals(seed.X) && stored.Y.Equals(seed.Y) && stored.Floor == seed.Floor)
            return false;

        stored.X = seed.X;
        stored.Y = seed.Y;
        stored.Floor = seed.Floor;
        return true;
    }

    private sealed record SeedData(List<Map> Maps);
}
