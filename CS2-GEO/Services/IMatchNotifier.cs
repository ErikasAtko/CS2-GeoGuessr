using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

/// <summary>
/// Tells everyone connected to a lobby how its match is going, without saying how the message gets there
/// (Dependency Inversion). Apart from <see cref="ILobbyNotifier"/>, so each service only sees the messages it sends
/// (Interface Segregation).
/// </summary>
public interface IMatchNotifier
{
    Task MatchStartedAsync(int lobbyId, StartMatchResultDto match);

    Task PlayerGuessedAsync(int lobbyId, PlayerGuessedDto guess);

    Task RoundCompletedAsync(int lobbyId, RoundCompletedDto round);

    /// <param name="lobbyId">The lobby the match was played in.</param>
    /// <param name="summary">The final standings, best first, and every round's results.</param>
    Task MatchFinishedAsync(int lobbyId, MatchSummaryDto summary);
}
