namespace CS2_GEO.Data;

/// <summary>What one run of <see cref="DatabaseSeeder"/> changed.</summary>
public record SeedResult(int MapsAdded, int LocationsAdded, int MapsUpdated, int LocationsUpdated)
{
    public bool ChangedAnything => MapsAdded + LocationsAdded + MapsUpdated + LocationsUpdated > 0;
}
