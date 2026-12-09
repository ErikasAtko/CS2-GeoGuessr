namespace CS2_GEO.Exceptions;

/// <summary>
/// Thrown when another registration claimed the same email between the availability check and the save.
/// An email that was already registered before the request is an ordinary result, not this exception.
/// </summary>
public class EmailTakenException() : GameException("Email is already registered");
