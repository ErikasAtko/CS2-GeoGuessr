namespace CS2_GEO.Dtos;

public record GameDto(List<string> MapCodes, List<RoundDto> Rounds);

public record RoundGuessDto(int LocationId, double? X, double? Y);

public record GameSummaryRequestDto(List<RoundGuessDto> Guesses);

public record RoundSummaryDto(
    int RoundNumber,
    string ImageUrl,
    double? DistanceUnits,
    int Score,
    string Tier,
    double? GuessX,
    double? GuessY,
    double ActualX,
    double ActualY,
    string MapCode,
    string MinimapUrl);

public record GameSummaryDto(int TotalScore, int MaxPossibleScore, double AverageScore, List<RoundSummaryDto> Rounds);
