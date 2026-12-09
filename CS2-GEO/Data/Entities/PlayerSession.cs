namespace CS2_GEO.Data.Entities;

/// <summary>
/// A sign-in of one <see cref="Player"/>, guest or registered: presenting the session's token again resolves
/// back to that player until <see cref="ExpiresAt"/>. Only a hash of the token is stored, so a leaked database
/// row can't be replayed as a login.
/// </summary>
public class PlayerSession
{
    public int Id { get; set; }
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;
    public string TokenHash { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
}
