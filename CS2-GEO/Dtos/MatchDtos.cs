namespace CS2_GEO.Dtos;

public record StartMatchRequestDto(string JoinCode);

public record MatchRoundDto(int RoundNumber, int LocationId, string MapCode, string ImageUrl, string MinimapUrl);

public record StartMatchResultDto(
    int MatchId,
    int LobbyId,
    int TotalRounds,
    MatchRoundDto Round,
    List<PlayerStandingDto> Standings,
    List<int> GuessedPlayerIds);

/// <summary>A guess for one round. <paramref name="RoundNumber"/> is the round the client is showing, so a guess for a round that already closed is rejected instead of being scored against the next one.</summary>
public record SubmitGuessRequestDto(int RoundNumber, double X, double Y);

public record SubmitGuessAckDto(int Score);

public record PlayerGuessedDto(int RoundNumber, int PlayerId);

public record PlayerRoundResultDto(int PlayerId, string Nickname, double X, double Y, double DistanceUnits, int Score, string Tier);

public record RoundCompletedDto(
    int RoundNumber,
    double ActualX,
    double ActualY,
    List<PlayerRoundResultDto> Results,
    MatchRoundDto? NextRound,
    List<PlayerStandingDto> Standings,
    int MaxScore);

public record PlayerStandingDto(int PlayerId, string Nickname, int TotalScore);

public record FinalStandingDto(int PlayerId, string Nickname, int TotalScore, int RoundsWon);

public record MatchRoundSummaryDto(MatchRoundDto Round, double ActualX, double ActualY, List<PlayerRoundResultDto> Results);

public record MatchSummaryDto(List<FinalStandingDto> Standings, List<MatchRoundSummaryDto> Rounds, int MaxPossibleScore);
