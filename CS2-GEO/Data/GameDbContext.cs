using CS2_GEO.Auth;
using CS2_GEO.Data.Entities;
using Microsoft.EntityFrameworkCore;

namespace CS2_GEO.Data;

public class GameDbContext(DbContextOptions<GameDbContext> options) : DbContext(options)
{
    public DbSet<Map> Maps => Set<Map>();
    public DbSet<Location> Locations => Set<Location>();

    public DbSet<Player> Players => Set<Player>();
    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<PlayerSession> PlayerSessions => Set<PlayerSession>();
    public DbSet<Lobby> Lobbies => Set<Lobby>();
    public DbSet<LobbyMembership> LobbyMemberships => Set<LobbyMembership>();
    public DbSet<Match> Matches => Set<Match>();
    public DbSet<MatchRound> MatchRounds => Set<MatchRound>();
    public DbSet<MatchParticipant> MatchParticipants => Set<MatchParticipant>();
    public DbSet<PlayerGuess> PlayerGuesses => Set<PlayerGuess>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Map>()
            .HasIndex(m => m.Code)
            .IsUnique();

        // One account per player, and the player row goes with it if it's ever deleted.
        modelBuilder.Entity<Account>(account =>
        {
            account.HasOne(a => a.Player)
                .WithOne(p => p.Account)
                .HasForeignKey<Account>(a => a.PlayerId);

            account.Property(a => a.Email).HasMaxLength(AccountRules.EmailMaxLength);
            account.Property(a => a.NormalizedEmail).HasMaxLength(AccountRules.EmailMaxLength);
            account.Property(a => a.Username).HasMaxLength(AccountRules.UsernameMaxLength);
            account.Property(a => a.NormalizedUsername).HasMaxLength(AccountRules.UsernameMaxLength);

            // Two concurrent registrations of the same email or name collide here instead of both succeeding.
            account.HasIndex(a => a.NormalizedEmail).IsUnique().HasDatabaseName(Account.UniqueEmailIndex);
            account.HasIndex(a => a.NormalizedUsername).IsUnique().HasDatabaseName(Account.UniqueUsernameIndex);
        });

        modelBuilder.Entity<PlayerSession>(session =>
        {
            session.Property(s => s.TokenHash).HasMaxLength(64); // hex SHA-256
            session.HasIndex(s => s.TokenHash).IsUnique();
        });

        modelBuilder.Entity<Lobby>(lobby =>
        {
            lobby.HasIndex(l => l.JoinCode).IsUnique();
            lobby.Property(l => l.MapCodes).HasDefaultValueSql("'{}'");
        });

        // A player can only be in a lobby once, so concurrent duplicate joins collide on this index instead of creating two rows.
        modelBuilder.Entity<LobbyMembership>()
            .HasIndex(m => new { m.LobbyId, m.PlayerId })
            .IsUnique();

        // A player can only participate in a match once.
        modelBuilder.Entity<MatchParticipant>()
            .HasIndex(p => new { p.MatchId, p.PlayerId })
            .IsUnique();

        // A player can only guess a given round once, so two concurrent submits collide here rather than both succeeding.
        modelBuilder.Entity<PlayerGuess>()
            .HasIndex(g => new { g.MatchRoundId, g.PlayerId })
            .IsUnique();
    }
}
