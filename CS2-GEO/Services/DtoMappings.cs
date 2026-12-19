using CS2_GEO.Data.Entities;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Dtos;
using CS2_GEO.Game;

namespace CS2_GEO.Services;

/// <summary>The one place that turns stored data into domain values and response shapes.</summary>
public static class DtoMappings
{
    public static Point ToPoint(this Location location) => new(location.X, location.Y, location.Floor);

    /// <summary>Converts a normalized minimap distance into Hammer units for this location's map.</summary>
    public static double ToMapUnits(this Location location, double normalizedDistance) =>
        normalizedDistance * location.Map.SizeUnits;

    public static double? DistanceUnitsOf(this Location location, GuessResult result) =>
        result.HasGuess ? location.ToMapUnits(result.Distance) : null;

    public static Point? ToPoint(this GuessRequestDto guess) => PointOf(guess.X, guess.Y, guess.Floor);

    public static Point? ToPoint(this RoundGuessDto guess) => PointOf(guess.X, guess.Y, guess.Floor);

    public static bool HasHalfAPoint(this GuessRequestDto guess) => guess.X.HasValue != guess.Y.HasValue;

    public static bool HasHalfAPoint(this RoundGuessDto guess) => guess.X.HasValue != guess.Y.HasValue;

    private static Point? PointOf(double? x, double? y, int floor) =>
        x is { } knownX && y is { } knownY ? new Point(knownX, knownY, floor) : null;

    public static RoundDto ToRoundDto(this Location location) =>
        new(location.Id, location.Map.Code, location.Map.MinimapUrl, location.ImageUrl);

    public static MapDto ToMapDto(this MapWithLocationCount entry) =>
        new(entry.Map.Id, entry.Map.Code, entry.Map.DisplayName, entry.Map.MinimapUrl, entry.LocationCount);

    public static LobbyDto ToLobbyDto(this Lobby lobby) => new(
        lobby.Id,
        lobby.JoinCode,
        lobby.Status.ToString(),
        lobby.MapCodes,
        lobby.RoundCount,
        lobby.MaxPlayers,
        lobby.Members
            .OrderBy(m => m.JoinedAt)
            .ThenBy(m => m.Id)
            .Select(m => new LobbyMemberDto(m.PlayerId, m.Player.Nickname, lobby.CountsAsReady(m), m.PlayerId == lobby.HostPlayerId))
            .ToList());

    public static StartMatchResultDto ToStartMatchResultDto(this Match match, MatchRound round, DateTime now, TimeSpan roundDuration) =>
        new(
            match.Id,
            match.LobbyId,
            match.Rounds.Count,
            round.ToMatchRoundDto(),
            match.StandingsBy(p => match.ScoreFromCompletedRounds(p.PlayerId)),
            round.Guesses.OrderBy(g => g.SubmittedAt).ThenBy(g => g.Id).Select(g => g.PlayerId).ToList(),
            round.TimeLeftMs(now),
            (long)roundDuration.TotalMilliseconds);

    /// <summary>How long the round has left at <paramref name="now"/>, or <c>null</c> if it has no deadline.</summary>
    public static long? TimeLeftMs(this MatchRound round, DateTime now) =>
        round.Deadline is { } deadline ? Math.Max(0, (long)(deadline - now).TotalMilliseconds) : null;

    public static MatchRoundDto ToMatchRoundDto(this MatchRound round) =>
        new(round.RoundNumber, round.LocationId, round.Location.Map.Code, round.Location.ImageUrl, round.Location.Map.MinimapUrl);

    public static List<PlayerStandingDto> ToStandings(this Match match) => match.StandingsBy(p => p.TotalScore);

    private static List<PlayerStandingDto> StandingsBy(this Match match, Func<MatchParticipant, int> scoreOf) =>
        match.Participants
            .Select(p => new PlayerStandingDto(p.PlayerId, p.Player.Nickname, scoreOf(p)))
            .OrderByDescending(s => s.TotalScore)
            .ToList();

    public static List<PlayerRoundResultDto> ToRoundResults(this IEnumerable<PlayerGuess> guesses, Match match, IScoreTierClassifier tiers) =>
        guesses
            .Select(g => new PlayerRoundResultDto(
                g.PlayerId,
                match.Participants.First(p => p.PlayerId == g.PlayerId).Player.Nickname,
                g.X,
                g.Y,
                g.Floor,
                g.Distance,
                g.Score,
                tiers.Classify(g.Score).ToString()))
            .ToList();

    public static MatchSummaryDto ToMatchSummaryDto(this Match match, IScoreTierClassifier tiers, int maxScore) =>
        new(
            match.Participants
                .OrderByDescending(p => p.TotalScore)
                .Select(p => new FinalStandingDto(p.PlayerId, p.Player.Nickname, p.TotalScore, match.RoundsWonBy(p.PlayerId)))
                .ToList(),
            match.Rounds
                .OrderBy(r => r.RoundNumber)
                .Select(r => new MatchRoundSummaryDto(r.ToMatchRoundDto(), r.Location.X, r.Location.Y, r.Location.Floor, r.Guesses.ToRoundResults(match, tiers)))
                .ToList(),
            maxScore * match.Rounds.Count);
}
