namespace CS2_GEO.Exceptions;

/// <summary>
/// Thrown when another registration claimed the same username between the availability check and the save.
/// A name that was already taken before the request is an ordinary result, not this exception.
/// </summary>
public class UsernameTakenException(string username) : GameException($"Username '{username}' is already taken")
{
    public string Username { get; } = username;
}
