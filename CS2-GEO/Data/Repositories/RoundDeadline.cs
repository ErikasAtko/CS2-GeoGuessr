namespace CS2_GEO.Data.Repositories;

/// <summary>When a running match's current round runs out.</summary>
public record RoundDeadline(int MatchId, int RoundNumber, DateTime Deadline);
