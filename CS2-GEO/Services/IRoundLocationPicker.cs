using CS2_GEO.Data.Entities;

namespace CS2_GEO.Services;

/// <summary>The locations drawn for a game, or the picked maps that have no locations to draw from.</summary>
public record MapDraw(List<Location> Locations, List<string> UnplayableMaps);

/// <summary>Picks the locations a singleplayer game or a multiplayer match is played on.</summary>
public interface IRoundLocationPicker
{
    /// <summary>
    /// Distinct random locations, each round on a random one of <paramref name="mapCodes"/>, or on any map when
    /// none are given. If a picked map has no locations, nothing is drawn and that map is named instead.
    /// </summary>
    Task<MapDraw> PickAsync(IReadOnlyCollection<string> mapCodes, int rounds, CancellationToken cancellationToken);
}
