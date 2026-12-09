namespace CS2_GEO.Data.Entities;

/// <summary>
/// Password credentials that make a <see cref="Entities.Player"/> registered. A player without an account is a guest.
/// </summary>
public class Account
{
    // Named explicitly so AccountRepository can tell from a unique violation which value was taken.
    public const string UniqueEmailIndex = "ix_accounts_normalized_email";
    public const string UniqueUsernameIndex = "ix_accounts_normalized_username";

    public int Id { get; set; }
    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;

    /// <summary>What the player signs in with, as they typed it. Never shown to other players.</summary>
    public string Email { get; set; } = "";

    /// <summary>
    /// <see cref="Email"/> upper-cased: the unique index is on this column, so one address can't own two accounts
    /// by changing its case.
    /// </summary>
    public string NormalizedEmail { get; set; } = "";

    /// <summary>The name as the player typed it, shown to others.</summary>
    public string Username { get; set; } = "";

    /// <summary>
    /// <see cref="Username"/> upper-cased: the unique index is on this column, so "Bob" and "bob" can't both register.
    /// </summary>
    public string NormalizedUsername { get; set; } = "";

    public string PasswordHash { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}
