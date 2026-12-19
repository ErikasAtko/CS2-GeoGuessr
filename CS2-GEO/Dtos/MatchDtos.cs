namespace CS2_GEO.Dtos;

public record StartMatchRequestDto(string JoinCode);

public record MatchRoundDto(int RoundNumber, int LocationId, string MapCode, string ImageUrl, string MinimapUrl);

/// <param name="RoundTimeLeftMs">
/// How long the round has left, counted from when this was sent rather than as a clock time, so a client whose
/// clock is off still counts down to the same moment. <c>null</c> for a round started before rounds had a deadline.
/// </param>
/// <param name="RoundDurationMs">The full length of a round (<see cref="Services.MatchOptions.RoundDuration"/>), for the timer's bar.</param>
public record StartMatchResultDto(
    int MatchId,
    int LobbyId,
    int TotalRounds,
    MatchRoundDto Round,
    List<PlayerStandingDto> Standings,
    List<int> GuessedPlayerIds,
    long? RoundTimeLeftMs,
    long RoundDurationMs);

/// <summary>A guess for one round. <paramref name="RoundNumber"/> is the round the client is showing, so a guess for a round that already closed is rejected instead of being scored against the next one.</summary>
public record SubmitGuessRequestDto(int RoundNumber, double X, double Y, int Floor = 0);

public record SubmitGuessAckDto(int Score);

/// <param name="RoundTimeLeftMs">How long the round has left, like <see cref="StartMatchResultDto.RoundTimeLeftMs"/>. The first guess shortens it.</param>
public record PlayerGuessedDto(int RoundNumber, int PlayerId, long? RoundTimeLeftMs);

public record PlayerRoundResultDto(int PlayerId, string Nickname, double X, double Y, int Floor, double DistanceUnits, int Score, string Tier);

/// <param name="NextRoundTimeLeftMs">
/// How long the next round has left, like <see cref="StartMatchResultDto.RoundTimeLeftMs"/>. Includes the time its
/// results are shown first (<see cref="Services.MatchOptions.ResultsShownFor"/>); <c>null</c> after the last round.
/// </param>
public record RoundCompletedDto(
    int RoundNumber,
    double ActualX,
    double ActualY,
    int ActualFloor,
    List<PlayerRoundResultDto> Results,
    MatchRoundDto? NextRound,
    List<PlayerStandingDto> Standings,
    int MaxScore,
    long? NextRoundTimeLeftMs);

public record PlayerStandingDto(int PlayerId, string Nickname, int TotalScore);

public record FinalStandingDto(int PlayerId, string Nickname, int TotalScore, int RoundsWon);

public record MatchRoundSummaryDto(MatchRoundDto Round, double ActualX, double ActualY, int ActualFloor, List<PlayerRoundResultDto> Results);

public record MatchSummaryDto(List<FinalStandingDto> Standings, List<MatchRoundSummaryDto> Rounds, int MaxPossibleScore);
