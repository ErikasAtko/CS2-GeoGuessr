using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;

namespace CS2_GEO.Tests.Integration;

/// <summary>
/// Gives every test request a client IP address, as if each came from its own machine. The in-memory test
/// server has none, so without this the whole suite would share one address and the real register/login rate
/// limit (per address) would start refusing the suite's own registrations. A test that wants several requests
/// to count as one machine sends the same address in the <see cref="Header"/> header.
/// <para>
/// Put in front of the app's own pipeline with an <see cref="IStartupFilter"/>, so the rate limiter already
/// sees the address.
/// </para>
/// </summary>
public sealed class TestClientAddresses : IStartupFilter
{
    public const string Header = "X-Test-Client-Address";

    private static int _lastAddress;

    /// <summary>An address no other request in the run has used.</summary>
    public static IPAddress Next() => new((uint)Interlocked.Increment(ref _lastAddress));

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use((context, nextMiddleware) =>
        {
            context.Connection.RemoteIpAddress = context.Request.Headers.TryGetValue(Header, out var address)
                ? IPAddress.Parse(address.ToString())
                : Next();
            return nextMiddleware(context);
        });
        next(app);
    };
}
