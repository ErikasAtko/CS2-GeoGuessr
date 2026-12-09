namespace CS2_GEO.Dtos;

public record RegisterRequestDto(string Email, string Username, string Password);

public record LoginRequestDto(string Email, string Password);

/// <summary>A signed-in account. <see cref="Token"/> goes in the <c>Authorization: Bearer</c> header of later requests.</summary>
public record AuthSessionDto(int AccountId, int PlayerId, string Username, string Email, string Token, DateTime ExpiresAt);

public record AccountDto(int Id, int PlayerId, string Username, string Email, DateTime CreatedAt);
