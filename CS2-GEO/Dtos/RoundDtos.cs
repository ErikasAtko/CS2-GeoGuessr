namespace CS2_GEO.Dtos;

public record RoundDto(int LocationId, string MapCode, string MinimapUrl, string ImageUrl);

public record GuessRequestDto(double? X, double? Y, int Floor = 0) : IGuessPointDto;

public record GuessResultDto(double ActualX, double ActualY, int ActualFloor, int? GuessFloor, double? DistanceUnits, int Score, int MaxScore, string Tier);
