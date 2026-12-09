using System.Text;
using CS2_GEO.Services;

namespace CS2_GEO.Cli;

/// <summary>
/// <c>dotnet run -- reset-password &lt;email&gt;</c>: the only way to reset a password. A developer runs it against
/// the database in appsettings.Local.json after confirming who is asking. The new password is read from the
/// terminal (hidden, typed twice) or from standard input when piped, never from the command line, which would
/// leave it in the shell history.
/// </summary>
public static class ResetPasswordCommand
{
    public const string Name = "reset-password";

    public static async Task<int> RunAsync(IServiceProvider services, string[] arguments)
    {
        if (arguments is not [var email])
        {
            Console.Error.WriteLine($"Usage: dotnet run -- {Name} <email>");
            return 2;
        }

        var password = ReadNewPassword();
        if (password is null)
        {
            Console.Error.WriteLine("The passwords don't match; nothing was changed.");
            return 1;
        }

        using var scope = services.CreateScope();
        var reset = scope.ServiceProvider.GetRequiredService<IPasswordResetService>();
        var result = await reset.ResetAsync(email, password, CancellationToken.None);

        switch (result)
        {
            case PasswordResetResult.Reset:
                Console.WriteLine($"Password reset for {email}. Every session of the account was signed out.");
                return 0;
            case PasswordResetResult.AccountNotFound:
                Console.Error.WriteLine($"No account is registered with {email}.");
                return 1;
            default:
                Console.Error.WriteLine("The password doesn't meet the rules (see AccountRules); nothing was changed.");
                return 1;
        }
    }

    // null when the two typed passwords differ.
    private static string? ReadNewPassword()
    {
        if (Console.IsInputRedirected)
            return Console.In.ReadLine() ?? "";

        var password = ReadHidden("New password: ");
        return ReadHidden("Repeat it: ") == password ? password : null;
    }

    private static string ReadHidden(string prompt)
    {
        Console.Write(prompt);
        var text = new StringBuilder();
        while (true)
        {
            var key = Console.ReadKey(intercept: true);
            if (key.Key == ConsoleKey.Enter)
                break;
            if (key.Key == ConsoleKey.Backspace)
            {
                if (text.Length > 0)
                    text.Length--;
            }
            else if (!char.IsControl(key.KeyChar))
            {
                text.Append(key.KeyChar);
            }
        }

        Console.WriteLine();
        return text.ToString();
    }
}
