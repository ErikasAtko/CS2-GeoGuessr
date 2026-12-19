namespace CS2_GEO.Dtos;

/// <summary>
/// A guess as the client sends it: both coordinates, or neither when the round ran out of time, and the floor of
/// the radar the pin is on (0 is the upper floor).
/// </summary>
public interface IGuessPointDto
{
    double? X { get; }
    double? Y { get; }
    int Floor { get; }
}
