namespace CS2_GEO.Data.Entities;

public class Map
{
    public int Id { get; set; }
    public string Code { get; set; } = "";
    public string DisplayName { get; set; } = "";

    public string MinimapUrl { get; set; } = "";

    /// <summary>Real-world width/height (Hammer units) the square minimap image spans edge-to-edge.</summary>
    public double SizeUnits { get; set; }

    /// <summary>How many floors the map's radar has. 1 for most maps; Nuke, Vertigo and Train have a lower floor too.</summary>
    public int FloorCount { get; set; } = 1;

    public List<Location> Locations { get; set; } = new();

    /// <summary>Whether a pin can be on this floor of the map's radar; 0 is the upper floor.</summary>
    public bool HasFloor(int floor) => floor >= 0 && floor < FloorCount;
}
