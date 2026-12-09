using System.Threading.RateLimiting;
using CS2_GEO.Data.Entities;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace CS2_GEO.Auth;

public static class AuthServiceCollectionExtensions
{
    /// <summary>
    /// Everything that identifies the caller: session tokens, password hashing, the session authentication
    /// scheme with its authorization policies, and the rate limit on register/login.
    /// </summary>
    public static IServiceCollection AddSessionAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<PlayerSessionOptions>(configuration.GetSection(PlayerSessionOptions.SectionName));
        services.Configure<AuthRateLimitOptions>(configuration.GetSection(AuthRateLimitOptions.SectionName));

        // All stateless, so one instance serves every request.
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<ISessionTokenService, SessionTokenService>();
        services.AddSingleton<ICredentialsPolicy, CredentialsPolicy>();
        services.AddSingleton<IPasswordHasher<Account>, PasswordHasher<Account>>();

        services.AddAuthentication(SessionAuthenticationDefaults.AuthenticationScheme)
            .AddScheme<AuthenticationSchemeOptions, SessionAuthenticationHandler>(SessionAuthenticationDefaults.AuthenticationScheme, configureOptions: null);

        services.AddAuthorizationBuilder()
            .AddPolicy(AuthorizationPolicies.RegisteredAccount, policy => policy
                .RequireAuthenticatedUser()
                .RequireClaim(SessionClaimTypes.AccountId));

        services.AddRateLimiter(limiter =>
        {
            limiter.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            limiter.AddPolicy(AuthRateLimitOptions.PolicyName, context =>
            {
                var options = context.RequestServices.GetRequiredService<IOptions<AuthRateLimitOptions>>().Value;
                return RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = options.PermitLimit, Window = options.Window });
            });
        });

        return services;
    }
}
