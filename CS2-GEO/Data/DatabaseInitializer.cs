using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data;

/// <summary>Brings the database up to date at startup, so Program.cs only wires the app together.</summary>
public static class DatabaseInitializer
{
    /// <summary>Applies pending EF migrations, then adds whatever the seed file has that the database doesn't yet.</summary>
    public static async Task InitializeDatabaseAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();

        // Not cancellable, on purpose: this runs before app.RunAsync(), and the host only starts
        // listening for Ctrl+C (ApplicationStopping) once it runs, so no token here would ever fire.
        // Ctrl+C during startup simply ends the process.
        await db.Database.MigrateAsync(CancellationToken.None);

        var seedPath = Path.Combine(AppContext.BaseDirectory, "Data", "Seed", "seed.json");
        var seeded = await DatabaseSeeder.SeedAsync(db, seedPath, CancellationToken.None);
        if (seeded.ChangedAnything)
        {
            app.Logger.LogInformation(
                "Seed file applied: {MapsAdded} maps and {LocationsAdded} locations added, {MapsUpdated} maps and {LocationsUpdated} locations updated",
                seeded.MapsAdded, seeded.LocationsAdded, seeded.MapsUpdated, seeded.LocationsUpdated);
        }
    }
}
