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

    public const int Success = 0;
    public const int Failure = 1;
    public const int UsageError = 2;

    /// <summary>Runs the command on the real console.</summary>
    public static Task<int> RunAsync(IServiceProvider services, string[] arguments) =>
        RunAsync(services, arguments, ReadNewPasswordFromConsole, Console.Out, Console.Error);

    /// <summary>
    /// Runs the command with its input and output supplied by the caller, so tests can drive it without a terminal.
    /// <paramref name="readNewPassword"/> returns the new password, or <c>null</c> if the two typed copies differed.
    /// </summary>
    public static async Task<int> RunAsync(
        IServiceProvider services,
        string[] arguments,
        Func<string?> readNewPassword,
        TextWriter output,
        TextWriter error)
    {
        if (arguments is not [var email])
        {
            await error.WriteLineAsync($"Usage: dotnet run -- {Name} <email>");
            return UsageError;
        }

        var password = readNewPassword();
        if (password is null)
        {
            await error.WriteLineAsync("The passwords don't match; nothing was changed.");
            return Failure;
        }

        using var scope = services.CreateScope();
        var reset = scope.ServiceProvider.GetRequiredService<IPasswordResetService>();
        var result = await reset.ResetAsync(email, password, CancellationToken.None);

        switch (result)
        {
            case PasswordResetResult.Reset:
                await output.WriteLineAsync($"Password reset for {email}. Every session of the account was signed out.");
                return Success;
            case PasswordResetResult.AccountNotFound:
                await error.WriteLineAsync($"No account is registered with {email}.");
                return Failure;
            default:
                await error.WriteLineAsync("The password doesn't meet the rules (see AccountRules); nothing was changed.");
                return Failure;
        }
    }

    // null when the two typed passwords differ. Not covered by tests: it needs a real keyboard.
    private static string? ReadNewPasswordFromConsole()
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
