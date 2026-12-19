using CS2_GEO.Auth;
using CS2_GEO.Cli;
using CS2_GEO.Data;
using CS2_GEO.Data.Repositories;
using CS2_GEO.Endpoints;
using CS2_GEO.Exceptions;
using CS2_GEO.Game;
using CS2_GEO.Hubs;
using CS2_GEO.Observability;
using CS2_GEO.Services;
using Microsoft.EntityFrameworkCore;

// "dotnet run -- reset-password <email>" runs a developer command instead of the server (see ResetPasswordCommand).
// Its arguments are not configuration, so the builder doesn't get them.
var isResetPassword = args is [ResetPasswordCommand.Name, ..];

var builder = WebApplication.CreateBuilder(isResetPassword ? [] : args);

builder.Configuration
    .AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true)
    .AddEnvironmentVariables();

builder.Services.AddDbContext<GameDbContext>(options => options
    .UseNpgsql(builder.Configuration.GetConnectionString("Default"))
    .UseSnakeCaseNamingConvention());

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy => policy
        .WithOrigins("http://localhost:5173")
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()); // SignalR's negotiate handshake needs this alongside a specific (non-wildcard) origin
});

builder.Services.AddSignalR();

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GameExceptionHandler>();

// Scoring is stateless, so one instance serves every request. A difficulty level would register different options.
builder.Services.AddSingleton(new ScoringOptions());
builder.Services.AddSingleton<IScoreTierClassifier, ThresholdScoreTierClassifier>();
builder.Services.AddSingleton<ExponentialScoreCalculator>();
builder.Services.AddSingleton<IScoreCalculator>(services => new WrongFloorScoreCalculator(
    services.GetRequiredService<ExponentialScoreCalculator>(),
    services.GetRequiredService<ScoringOptions>(),
    services.GetRequiredService<IScoreTierClassifier>()));
builder.Services.AddSingleton<IGameScorer, GameScorer>();

// Repositories share the request's DbContext, so they are scoped like it.
// QueryRepository<T> is registered as an open generic: one registration serves every entity type,
// and the container closes it (QueryRepository<Lobby>, QueryRepository<Location>, ...) on demand.
builder.Services.AddScoped(typeof(QueryRepository<>));
builder.Services.AddScoped<IMapRepository, MapRepository>();
builder.Services.AddScoped<ILocationRepository, LocationRepository>();
builder.Services.AddScoped<IPlayerRepository, PlayerRepository>();
builder.Services.AddScoped<IPlayerSessionRepository, PlayerSessionRepository>();
builder.Services.AddScoped<IAccountRepository, AccountRepository>();
builder.Services.AddScoped<ILobbyRepository, LobbyRepository>();
builder.Services.AddScoped<IMatchRepository, MatchRepository>();
builder.Services.AddScoped<IPlayerStatsRepository, PlayerStatsRepository>();
builder.Services.AddScoped<ILiveGamesRepository, LiveGamesRepository>();

builder.Services.AddScoped<IMapsService, MapsService>();
builder.Services.AddScoped<IRoundLocationPicker, RoundLocationPicker>();
builder.Services.AddScoped<IGamesService, GamesService>();
builder.Services.AddScoped<IRoundsService, RoundsService>();
builder.Services.AddScoped<ISessionService, SessionService>();
builder.Services.AddScoped<IGuestSessionService, GuestSessionService>();
builder.Services.AddScoped<IAccountService, AccountService>();
builder.Services.AddScoped<IPasswordResetService, PasswordResetService>();
builder.Services.AddSingleton<IPlayerStatsCalculator, PlayerStatsCalculator>();
builder.Services.AddScoped<IPlayerStatsService, PlayerStatsService>();

// Who's calling: a session token (guest or account) becomes the request's ClaimsPrincipal.
builder.Services.AddSessionAuthentication(builder.Configuration);
builder.Services.AddScoped<ILobbyService, LobbyService>();
builder.Services.AddScoped<ILobbyMapsService, LobbyMapsService>();
builder.Services.AddScoped<IMatchService, MatchService>();
builder.Services.AddScoped<IMatchRoundService, MatchRoundService>();

// Per-lobby and per-name locking and live-connection tracking all have to outlive a single request's
// scoped services, so they're singletons.
builder.Services.AddSingleton<ILobbyGate, LobbyGate>();
builder.Services.AddSingleton<IPlayerNameGate, PlayerNameGate>();
builder.Services.AddSingleton<IConnectionRegistry, ConnectionRegistry>();
builder.Services.AddSingleton<ILobbyPresence>(services => services.GetRequiredService<IConnectionRegistry>());

// How the services reach connected players. Stateless, so one instance per interface is fine.
builder.Services.AddSingleton<ILobbyNotifier, SignalRNotifier>();
builder.Services.AddSingleton<IMatchNotifier, SignalRNotifier>();

builder.Services.Configure<LobbyOptions>(builder.Configuration.GetSection(LobbyOptions.SectionName));
builder.Services.AddSingleton<LobbyDepartures>();
builder.Services.AddSingleton<ILobbyDepartures>(services => services.GetRequiredService<LobbyDepartures>());
builder.Services.AddHostedService(services => services.GetRequiredService<LobbyDepartures>());

builder.Services.Configure<MatchOptions>(builder.Configuration.GetSection(MatchOptions.SectionName));
builder.Services.AddSingleton<IRoundClock, RoundClock>();
builder.Services.AddSingleton<RoundDeadlines>();
builder.Services.AddSingleton<IRoundDeadlines>(services => services.GetRequiredService<RoundDeadlines>());
builder.Services.AddHostedService(services => services.GetRequiredService<RoundDeadlines>());

builder.Services.AddObservability();

var app = builder.Build();

if (isResetPassword)
{
    Environment.ExitCode = await ResetPasswordCommand.RunAsync(app.Services, args[1..]);
    return;
}

await app.InitializeDatabaseAsync();

app.UseExceptionHandler();
app.UseCors("Frontend");
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapObservability();

app.MapMapsApi();
app.MapRoundsApi();
app.MapGamesApi();
app.MapGuestSessionsApi();
app.MapAccountsApi();
app.MapPlayersApi();
app.MapLobbiesApi();
app.MapMatchesApi();
// A hub connection is one request that lasts as long as the tab is open, which would ruin the request durations.
app.MapHub<MultiplayerHub>("/hubs/multiplayer").DisableHttpMetrics();

await app.RunAsync();
