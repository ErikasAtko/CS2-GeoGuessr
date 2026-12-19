namespace CS2_GEO.Game;

/// <summary>A location expressed as normalized (0-1) coordinates on a minimap image, and which floor's minimap that is (0 is the upper floor).</summary>
public readonly struct Point
{
    public double X { get; }
    public double Y { get; }
    public int Floor { get; }

    public Point(double x, double y, int floor = 0)
    {
        X = x;
        Y = y;
        Floor = floor;
    }
}
