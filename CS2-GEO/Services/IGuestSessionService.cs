using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public enum CreateGuestSessionError
{
    InvalidNickname,

    /// <summary>The nickname is a registered account's username, which only its password can sign in to.</summary>
    NicknameTaken,
}

public record CreateGuestSessionResult(GuestSessionDto? Session, CreateGuestSessionError? Error);

public interface IGuestSessionService
{
    /// <summary>
    /// Signs in as a guest: reconnects to the existing guest with that nickname (case-insensitive),
    /// or creates a new one.
    /// </summary>
    Task<CreateGuestSessionResult> CreateAsync(string nickname, CancellationToken cancellationToken);
}
