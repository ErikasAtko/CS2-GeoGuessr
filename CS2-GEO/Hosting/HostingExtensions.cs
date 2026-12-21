using Microsoft.AspNetCore.HttpOverrides;
using IPNetwork = System.Net.IPNetwork;

namespace CS2_GEO.Hosting;

/// <summary>Where the app runs: which browser pages may call it, the proxy in front of it, and the frontend it serves.</summary>
public static class HostingExtensions
{
    public const string FrontendCorsPolicy = "Frontend";

    /// <summary>
    /// Lets the pages at "Cors:AllowedOrigins" call the API and the hub from another address. In development that's
    /// the Vite dev server (see appsettings.Development.json). A production build is served by the API itself, from
    /// the same address, so it needs none and the list stays empty.
    /// </summary>
    public static IServiceCollection AddFrontendCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
        return services.AddCors(options => options.AddPolicy(FrontendCorsPolicy, policy => policy
            .WithOrigins(origins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials())); // SignalR's negotiate handshake needs this alongside specific (non-wildcard) origins
    }

    /// <summary>
    /// Behind a reverse proxy every request comes from the proxy's address. Believing its X-Forwarded-For header
    /// gives each player their own address again, which the register/login rate limit counts per address: without
    /// it, one player's failed logins would lock everyone out. See <see cref="TrustedProxyOptions"/>.
    /// </summary>
    public static IServiceCollection AddTrustedProxy(this IServiceCollection services, IConfiguration configuration)
    {
        var networks = configuration.GetSection(TrustedProxyOptions.SectionName).Get<TrustedProxyOptions>()?.Networks ?? [];
        var parsed = networks.Select(ParseNetwork).ToList();

        return services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

            // The defaults trust loopback. Only the configured proxy is trusted, so nothing is without configuration.
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            foreach (var network in parsed)
                options.KnownIPNetworks.Add(network);
        });
    }

    /// <summary>
    /// Serves wwwroot: the location images, and in a production image the built frontend too (the Dockerfile copies it
    /// in), with "/" answering with its index.html.
    /// </summary>
    public static WebApplication UseFrontend(this WebApplication app)
    {
        app.UseDefaultFiles();
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = context =>
            {
                var headers = context.Context.Response.Headers;

                // Asked for again on every visit: after a deploy it names new bundles, and the old ones are gone.
                if (context.File.Name == "index.html")
                    headers.CacheControl = "no-cache";
                // Vite puts a hash of the content in these file names, so a name never gets different content.
                else if (context.Context.Request.Path.StartsWithSegments("/assets"))
                    headers.CacheControl = "public, max-age=31536000, immutable";
            },
        });
        return app;
    }

    private static IPNetwork ParseNetwork(string network) =>
        IPNetwork.TryParse(network, out var parsed)
            ? parsed
            : throw new InvalidOperationException($"{TrustedProxyOptions.SectionName}:Networks has '{network}', which is not a network like 172.30.55.0/24.");
}
