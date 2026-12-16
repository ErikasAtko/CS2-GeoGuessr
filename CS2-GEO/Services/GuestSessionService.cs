using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;

namespace CS2_GEO.Services;

public class GuestSessionService(
    IPlayerRepository players,
    IAccountRepository accounts,
    ISessionService sessions,
    IPlayerNameGate names,
    TimeProvider time) : IGuestSessionService
{
    private const int NicknameMaxLength = 32;

    public async Task<CreateGuestSessionResult> CreateAsync(string nickname, CancellationToken cancellationToken)
    {
        // System.Text.Json doesn't enforce non-nullable reference types at runtime, so a missing
        // field in the request body still binds to null despite the parameter's compile-time type.
        nickname = nickname?.Trim() ?? "";
        if (nickname.Length is < 1 or > NicknameMaxLength)
            return new CreateGuestSessionResult(null, CreateGuestSessionError.InvalidNickname);

        // Held until the session (and a new guest with it) is saved, so a registration or another guest
        // sign-in with the same name waits and then sees this player.
        using var _ = await names.AcquireAsync(nickname, cancellationToken);

        // Without this a guest could take a registered player's name and pass for them in a lobby.
        if (await accounts.FindByNormalizedUsernameAsync(AccountRules.NormalizeUsername(nickname), cancellationToken) is not null)
            return new CreateGuestSessionResult(null, CreateGuestSessionError.NicknameTaken);

        // No password behind a guest: typing a taken guest name reclaims that player outright, active
        // game included. Case-insensitive so "Bob" and "bob" land on the same player instead of
        // silently forking into two.
        var player = await players.FindGuestByNicknameAsync(nickname, cancellationToken)
            ?? new Player { Nickname = nickname, CreatedAt = time.GetUtcNow().UtcDateTime };

        var session = await sessions.IssueAsync(player, cancellationToken);

        return new CreateGuestSessionResult(new GuestSessionDto(player.Id, player.Nickname, session.Token), null);
    }
}
