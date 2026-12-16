using CS2_GEO.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;

[assembly: AssemblyFixture(typeof(CS2_GEO.Tests.Integration.Cs2GeoApiFactory))]

namespace CS2_GEO.Tests.Integration;

/// <summary>
/// The real application (Program.cs) started in memory, against its own empty PostgreSQL database
/// (see <see cref="TestDatabase"/>). Startup applies the migrations and the seed file, exactly as it
/// does for a developer.
/// <para>
/// An assembly fixture: one database and one running app for the whole test run, because starting
/// them per test would be slow. Every test therefore creates its own players and lobbies and never
/// relies on what another test left behind; the seeded maps are the only shared data, and no test
/// changes them.
/// </para>
/// </summary>
public class Cs2GeoApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private TestDatabase? _database;
    private volatile bool _databaseLooksDown;

    /// <summary>
    /// While set, the database health check fails as if the server were gone, without touching the real one that
    /// the other tests use. Only for tests that don't run in parallel with others.
    /// </summary>
    public bool DatabaseLooksDown { get => _databaseLooksDown; set => _databaseLooksDown = value; }

    public async ValueTask InitializeAsync()
    {
        _database = await TestDatabase.CreateAsync();

        // Started here, once, instead of lazily on the first CreateClient: test classes run in
        // parallel, and two of them starting the app at the same moment would migrate twice at once.
        StartServer();

        // Program.cs also reads appsettings.Local.json, the developer's own database. Make sure the
        // test connection string won before any test writes anything.
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GameDbContext>();
        if (db.Database.GetConnectionString() != _database.ConnectionString)
            throw new InvalidOperationException("The app under test is not using the test database; refusing to run tests against it.");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // The real register/login rate limit stays on: each request gets its own client address instead.
        builder.ConfigureServices(services => services.AddSingleton<IStartupFilter, TestClientAddresses>());

        builder.ConfigureServices(services =>
        {
            services.PostConfigure<HealthCheckServiceOptions>(options =>
            {
                foreach (var registration in options.Registrations)
                {
                    var realCheck = registration.Factory;
                    registration.Factory = provider => DatabaseLooksDown ? new FailingCheck() : realCheck(provider);
                }
            });
            // More often than the real 5 seconds, so the tests don't wait that long for the next check.
            services.PostConfigure<HealthCheckPublisherOptions>(options => options.Period = TimeSpan.FromSeconds(1));
        });

        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = _database!.ConnectionString,
            // Development logs every SQL command; in test output that buries the actual failure. The
            // command log is off entirely because the first migration on an empty database always logs
            // a failed query (the migrations history table doesn't exist yet); real failures still
            // reach the tests as exceptions.
            ["Logging:LogLevel:Default"] = "Warning",
            ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "None",
            // Shorter than the real 5 seconds, so the tests of closing the tab don't wait that long.
            ["Lobbies:ReconnectGrace"] = "00:00:01",
        }));
    }

    private sealed class FailingCheck : IHealthCheck
    {
        public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default) =>
            Task.FromResult(HealthCheckResult.Unhealthy("Cannot connect to the database."));
    }

    /// <summary>
    /// A hub connection that goes through the in-memory test server instead of a real port.
    /// Long polling, because it only needs plain HTTP requests, which the test server handles directly.
    /// </summary>
    public HubConnection CreateHubConnection() =>
        new HubConnectionBuilder()
            .WithUrl(new Uri(Server.BaseAddress, "hubs/multiplayer"), options =>
            {
                options.HttpMessageHandlerFactory = _ => Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
            })
            .Build();

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        if (_database is not null)
            await _database.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
