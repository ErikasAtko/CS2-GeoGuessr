using System.Text.Json;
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

    // The app seeds on every start. A restart with the same file must keep the data as it is, not add the maps
    // again. Adding to and updating a database that has players is in SeederTests, on a database of its own.
    [Fact]
    public async Task Seed_SameFileAgain_ChangesNothing()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        var mapsBefore = await db.Maps.CountAsync(Cancellation);
        var locationsBefore = await db.Locations.CountAsync(Cancellation);

        var result = await DatabaseSeeder.SeedAsync(db, SeedPath, Cancellation);

        Assert.True(mapsBefore > 0, "The test database should have been seeded at startup");
        Assert.Equal(new SeedResult(0, 0, 0, 0), result);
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
