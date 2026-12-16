namespace CS2_GEO.Data.Repositories;

/// <summary>
/// What the metrics need from stored lobbies and matches, without saying where they are stored (Dependency
/// Inversion). Synchronous, unlike the other repositories: a metrics gauge is read by a synchronous callback.
/// </summary>
public interface ILiveGamesRepository
{
    /// <summary>How many of these lobbies haven't finished.</summary>
    int CountUnfinishedLobbies(IReadOnlyCollection<int> lobbyIds);

    /// <summary>How many matches are in progress in these lobbies.</summary>
    int CountMatchesInProgress(IReadOnlyCollection<int> lobbyIds);
}
