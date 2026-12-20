using System.Text.Json;
using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data;

/// <summary>
/// Brings the maps and locations in the database up to the seed file, so a database seeded before new maps or
/// locations were added gets them on the next start, without being reset.
/// </summary>
public static class DatabaseSeeder
{
    /// <summary>
    /// Adds the maps (by code) and locations (by image) the database doesn't have yet, and keeps each map's floor
    /// count and each location's floor as the seed file has them. Never removes anything: past matches still point
    /// at the locations they were played on.
    /// </summary>
    public static async Task SeedAsync(GameDbContext db, string path, CancellationToken cancellationToken)
    {
        await using var stream = File.OpenRead(path);

        var seed = await JsonSerializer.DeserializeAsync<SeedData>(
            stream, new JsonSerializerOptions(JsonSerializerDefaults.Web), cancellationToken);

        if (seed?.Maps is null || seed.Maps.Count == 0)
            throw new InvalidDataException("Seed file contains no maps");

        var stored = await db.Maps.Include(m => m.Locations).ToDictionaryAsync(m => m.Code, cancellationToken);
        foreach (var map in seed.Maps)
        {
            if (stored.TryGetValue(map.Code, out var storedMap))
                Update(storedMap, map);
            else
                db.Maps.Add(map);
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static void Update(Map stored, Map seeded)
    {
        stored.FloorCount = seeded.FloorCount;

        var storedLocations = stored.Locations.ToDictionary(l => l.ImageUrl);
        foreach (var location in seeded.Locations)
        {
            if (storedLocations.TryGetValue(location.ImageUrl, out var storedLocation))
                storedLocation.Floor = location.Floor;
            else
                stored.Locations.Add(location);
        }
    }

    private sealed record SeedData(List<Map> Maps);
}
