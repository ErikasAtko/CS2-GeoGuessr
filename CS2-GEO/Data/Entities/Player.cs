namespace CS2_GEO.Data.Entities;

public class Player
{
    public int Id { get; set; }
    public string Nickname { get; set; } = "";
    public DateTime CreatedAt { get; set; }

    /// <summary>The player's login, or <c>null</c> for a guest.</summary>
    public Account? Account { get; set; }
}
