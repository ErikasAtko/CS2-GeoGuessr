using System.Text.Json;
using System.Text.Json.Nodes;
using CS2_GEO.Data;
using CS2_GEO.Data.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace CS2_GEO.Tests.Integration;

public class DatabaseTests(Cs2GeoApiFactory factory)
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static string SeedPath => Path.Combine(AppContext.BaseDirectory, "Data", "Seed", "seed.json");

    // Fails when an entity changed but nobody ran `dotnet ef migrations add`. Startup would then
    // refuse to migrate (PendingModelChangesWarning) and the app wouldn't start at all; this
    // test names the actual cause instead.
    [Fact]
    public void Model_HasNoChangesWithoutAMigration()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();

        Assert.False(db.Database.HasPendingModelChanges());
    }

    // The app seeds on every start. A restart must keep the data as it is, not add the maps again.
    [Fact]
    public async Task Seed_DatabaseAlreadyHasMaps_AddsNothing()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        var mapsBefore = await db.Maps.CountAsync(Cancellation);
        var locationsBefore = await db.Locations.CountAsync(Cancellation);

        await DatabaseSeeder.SeedAsync(db, SeedPath, Cancellation);

        Assert.True(mapsBefore > 0, "The test database should have been seeded at startup");
        Assert.Equal(mapsBefore, await db.Maps.CountAsync(Cancellation));
        Assert.Equal(locationsBefore, await db.Locations.CountAsync(Cancellation));
    }

    [Fact]
    public async Task Seed_ReadsEachLocationsFloor_AndAMissingOneIsTheUpperFloor()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        using var seed = JsonDocument.Parse(await File.ReadAllTextAsync(SeedPath, Cancellation));
        var seededFloors = seed.RootElement.GetProperty("maps").EnumerateArray()
            .SelectMany(map => map.GetProperty("locations").EnumerateArray())
            .ToDictionary(
                location => location.GetProperty("imageUrl").GetString()!,
                location => location.TryGetProperty("floor", out var floor) ? floor.GetInt32() : 0);

        var storedFloors = await db.Locations.ToDictionaryAsync(l => l.ImageUrl, l => l.Floor, Cancellation);

        Assert.Contains(1, seededFloors.Values);
        Assert.Equal(seededFloors.OrderBy(f => f.Key), storedFloors.OrderBy(f => f.Key));
    }

    // A database seeded before a map or location was added gets it on the next start, and floors follow the seed
    // file, without anything being added twice. Inside a transaction that is rolled back, so other tests never see it.
    [Fact]
    public async Task Seed_DatabaseFromAnOlderSeed_AddsWhatIsMissingAndKeepsFloorsInStep()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        await using var transaction = await db.Database.BeginTransactionAsync(Cancellation);

        var seed = JsonNode.Parse(await File.ReadAllTextAsync(SeedPath, Cancellation))!;
        var maps = seed["maps"]!.AsArray();
        var dust2 = maps.Single(m => (string?)m!["code"] == "de_dust2")!;
        var movedLocation = (string)dust2["locations"]![0]!["imageUrl"]!;
        dust2["floorCount"] = 2;
        dust2["locations"]![0]!["floor"] = 1;
        dust2["locations"]!.AsArray().Add(new JsonObject { ["imageUrl"] = "/images/de_dust2/new.jpg", ["x"] = 0.5, ["y"] = 0.5 });
        maps.Add(new JsonObject
        {
            ["code"] = "de_new",
            ["displayName"] = "New",
            ["minimapUrl"] = "/images/maps/de_new.png",
            ["sizeUnits"] = 4096,
            ["locations"] = new JsonArray(new JsonObject { ["imageUrl"] = "/images/de_new/0001.jpg", ["x"] = 0.1, ["y"] = 0.2 }),
        });
        var path = Path.Combine(Path.GetTempPath(), $"seed-{Guid.NewGuid():N}.json");
        await File.WriteAllTextAsync(path, seed.ToJsonString(), Cancellation);
        var locationsBefore = await db.Locations.CountAsync(Cancellation);

        try
        {
            await DatabaseSeeder.SeedAsync(db, path, Cancellation);
            await DatabaseSeeder.SeedAsync(db, path, Cancellation);
        }
        finally
        {
            File.Delete(path);
        }

        db.ChangeTracker.Clear();
        Assert.Equal(locationsBefore + 2, await db.Locations.CountAsync(Cancellation));
        Assert.True(await db.Locations.AnyAsync(l => l.ImageUrl == "/images/de_dust2/new.jpg", Cancellation));
        Assert.Equal(1, await db.Locations.Where(l => l.ImageUrl == movedLocation).Select(l => l.Floor).SingleAsync(Cancellation));
        Assert.Equal(2, await db.Maps.Where(m => m.Code == "de_dust2").Select(m => m.FloorCount).SingleAsync(Cancellation));
        Assert.Equal(1, await db.Maps.Where(m => m.Code == "de_new").Select(m => m.FloorCount).SingleAsync(Cancellation));
    }

    [Fact]
    public async Task Seed_GivesTheMapsWithALowerFloorTwoFloors()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();

        var floorCounts = await db.Maps.ToDictionaryAsync(m => m.Code, m => m.FloorCount, Cancellation);

        Assert.All(["de_nuke", "de_vertigo", "de_train"], code => Assert.Equal(2, floorCounts[code]));
        Assert.Equal(1, floorCounts["de_dust2"]);
    }

    // The token has to reach EF Core itself, not stop at the repository: a request that is already
    // cancelled must not run its query at all.
    [Fact]
    public async Task Repository_CancelledToken_DoesNotRunTheQuery()
    {
        using var scope = factory.Services.CreateScope();
        var locations = scope.ServiceProvider.GetRequiredService<ILocationRepository>();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => locations.GetRandomAsync(null, 5, new CancellationToken(canceled: true)));
    }
}
