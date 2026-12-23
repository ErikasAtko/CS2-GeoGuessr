using System.Text.Json;
using CS2_GEO.Data;
using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Tests.Integration;

/// <summary>
/// The seed file applied to a database that already has content and players, the way a deployed server gets new maps.
/// These change the maps, which every other test shares (see <see cref="Cs2GeoApiFactory"/>), so they run against a
/// database of their own, emptied before each test. Tests in one class never run at the same time, so they can share it.
/// </summary>
public sealed class SeederTests(SeederTests.OwnDatabase database) : IClassFixture<SeederTests.OwnDatabase>, IDisposable
{
    private static CancellationToken Cancellation => TestContext.Current.CancellationToken;

    private static string RealSeedPath => Path.Combine(AppContext.BaseDirectory, "Data", "Seed", "seed.json");

    private readonly string _seedPath = Path.Combine(Path.GetTempPath(), $"cs2guessr-seed-{Guid.NewGuid():N}.json");

    [Fact]
    public async Task Seed_EmptyDatabase_AddsEveryMapAndLocation()
    {
        await using var db = await database.EmptyAsync();
        using var file = JsonDocument.Parse(await File.ReadAllTextAsync(RealSeedPath, Cancellation));
        var maps = file.RootElement.GetProperty("maps").EnumerateArray().ToList();
        var locations = maps.Sum(map => map.GetProperty("locations").GetArrayLength());

        var result = await DatabaseSeeder.SeedAsync(db, RealSeedPath, Cancellation);

        Assert.Equal(new SeedResult(maps.Count, locations, 0, 0), result);
        Assert.Equal(maps.Count, await db.Maps.CountAsync(Cancellation));
        Assert.Equal(locations, await db.Locations.CountAsync(Cancellation));
    }

    [Fact]
    public async Task Seed_NewMapsAndLocations_AreAdded_AndPlayersKeepTheirMatches()
    {
        await using var db = await database.EmptyAsync();
        await SeedAsync(db, new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1)));
        var oldLocation = await db.Locations.SingleAsync(Cancellation);
        var guessId = await PlayAMatchOnAsync(db, oldLocation);

        var result = await SeedAsync(db,
            new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1), new SeedLocation("/images/one/2.jpg", 0.2, 0.2)),
            new SeedMap("de_two", "Two", new SeedLocation("/images/two/1.jpg", 0.3, 0.3, Floor: 1)));

        Assert.Equal(new SeedResult(MapsAdded: 1, LocationsAdded: 2, MapsUpdated: 0, LocationsUpdated: 0), result);
        db.ChangeTracker.Clear();
        Assert.Equal(new[] { "/images/one/1.jpg", "/images/one/2.jpg", "/images/two/1.jpg" }, await db.Locations.OrderBy(l => l.ImageUrl).Select(l => l.ImageUrl).ToListAsync(Cancellation));
        Assert.Equal(1, (await db.Locations.SingleAsync(l => l.ImageUrl == "/images/two/1.jpg", Cancellation)).Floor);

        // The player, their match and their guess are all still there, on the same location as before.
        var guess = await db.PlayerGuesses.Include(g => g.MatchRound).Include(g => g.Player).SingleAsync(g => g.Id == guessId, Cancellation);
        Assert.Equal(oldLocation.Id, guess.MatchRound.LocationId);
        Assert.Equal("Seeded", guess.Player.Nickname);
        Assert.Equal(4321, guess.Score);
    }

    [Fact]
    public async Task Seed_ChangedDetails_AreUpdatedInPlace()
    {
        await using var db = await database.EmptyAsync();
        await SeedAsync(db, new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1)));
        var before = await db.Locations.SingleAsync(Cancellation);

        var result = await SeedAsync(db, new SeedMap("de_one", "One renamed", new SeedLocation("/images/one/1.jpg", 0.5, 0.6, Floor: 1)));

        Assert.Equal(new SeedResult(MapsAdded: 0, LocationsAdded: 0, MapsUpdated: 1, LocationsUpdated: 1), result);
        db.ChangeTracker.Clear();
        var after = await db.Locations.Include(l => l.Map).SingleAsync(Cancellation);
        Assert.Equal(before.Id, after.Id);
        Assert.Equal((0.5, 0.6, 1), (after.X, after.Y, after.Floor));
        Assert.Equal("One renamed", after.Map.DisplayName);
    }

    [Fact]
    public async Task Seed_ContentNoLongerInTheFile_IsKept()
    {
        await using var db = await database.EmptyAsync();
        await SeedAsync(db,
            new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1), new SeedLocation("/images/one/2.jpg", 0.2, 0.2)),
            new SeedMap("de_two", "Two", new SeedLocation("/images/two/1.jpg", 0.3, 0.3)));

        var result = await SeedAsync(db, new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1)));

        Assert.Equal(new SeedResult(0, 0, 0, 0), result);
        Assert.Equal(2, await db.Maps.CountAsync(Cancellation));
        Assert.Equal(3, await db.Locations.CountAsync(Cancellation));
    }

    [Fact]
    public async Task Seed_SameImageTwiceInTheFile_IsRefused()
    {
        await using var db = await database.EmptyAsync();

        var error = await Assert.ThrowsAsync<InvalidDataException>(() => SeedAsync(db,
            new SeedMap("de_one", "One", new SeedLocation("/images/one/1.jpg", 0.1, 0.1)),
            new SeedMap("de_two", "Two", new SeedLocation("/images/one/1.jpg", 0.3, 0.3))));

        Assert.Contains("/images/one/1.jpg", error.Message);
        Assert.Equal(0, await db.Maps.CountAsync(Cancellation));
    }

    public void Dispose() => File.Delete(_seedPath);

    private async Task<SeedResult> SeedAsync(GameDbContext db, params SeedMap[] maps)
    {
        await File.WriteAllTextAsync(_seedPath, JsonSerializer.Serialize(new { maps }, JsonSerializerOptions.Web), Cancellation);
        return await DatabaseSeeder.SeedAsync(db, _seedPath, Cancellation);
    }

    // Everything a finished round of a match stores about a player, with its guess on the given location.
    private static async Task<int> PlayAMatchOnAsync(GameDbContext db, Location location)
    {
        var now = DateTime.UtcNow;
        var player = new Player { Nickname = "Seeded", CreatedAt = now };
        var lobby = new Lobby { JoinCode = "SEEDED", HostPlayer = player, Status = LobbyStatus.Finished, CreatedAt = now };
        var match = new Match { Lobby = lobby, Status = MatchStatus.Finished, StartedAt = now, FinishedAt = now };
        var round = new MatchRound { Match = match, RoundNumber = 1, LocationId = location.Id, CompletedAt = now };
        var guess = new PlayerGuess { MatchRound = round, Player = player, X = 0.1, Y = 0.1, Distance = 10, Score = 4321, SubmittedAt = now };
        match.Participants.Add(new MatchParticipant { Player = player, TotalScore = 4321 });

        db.PlayerGuesses.Add(guess);
        await db.SaveChangesAsync(Cancellation);
        return guess.Id;
    }

    private sealed record SeedMap(string Code, string DisplayName, params SeedLocation[] Locations)
    {
        public string MinimapUrl => $"/images/maps/{Code}.png";
        public double SizeUnits => 4096;
    }

    private sealed record SeedLocation(string ImageUrl, double X, double Y, int Floor = 0);

    /// <summary>A database for this class only, migrated once and emptied again before each test.</summary>
    public sealed class OwnDatabase : IAsyncLifetime
    {
        private TestDatabase? _database;

        public async ValueTask InitializeAsync()
        {
            _database = await TestDatabase.CreateAsync();
            await using var db = Open();
            await db.Database.MigrateAsync(TestContext.Current.CancellationToken);
        }

        public async Task<GameDbContext> EmptyAsync()
        {
            var db = Open();
            // Every other table refers to a map or a player, directly or through another table, so CASCADE empties them too.
            await db.Database.ExecuteSqlRawAsync("TRUNCATE maps, players RESTART IDENTITY CASCADE", Cancellation);
            return db;
        }

        private GameDbContext Open() => new(new DbContextOptionsBuilder<GameDbContext>()
            .UseNpgsql(_database!.ConnectionString)
            .UseSnakeCaseNamingConvention()
            .Options);

        public async ValueTask DisposeAsync()
        {
            if (_database is not null)
                await _database.DisposeAsync();
        }
    }
}
