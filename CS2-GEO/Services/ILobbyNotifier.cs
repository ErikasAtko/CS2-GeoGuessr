using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

/// <summary>Tells everyone connected to a lobby about it, without saying how the message gets there (Dependency Inversion).</summary>
public interface ILobbyNotifier
{
    /// <summary>The lobby's members, host or status changed.</summary>
    Task LobbyUpdatedAsync(LobbyDto lobby);
}
