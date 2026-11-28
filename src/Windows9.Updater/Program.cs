using System.Diagnostics;
using Windows9.Core.Constants;
using Windows9.Services.Updates;

namespace Windows9.Updater;

public static class Program
{
    public static async Task<int> Main(string[] args)
    {
        Console.WriteLine($"{ProductInfo.FullVersionDisplay} — Native Update Installer");
        var options = ParseArgs(args);

        if (!options.TryGetValue("--package", out var packagePath) ||
            !options.TryGetValue("--target", out var targetDir))
        {
            Console.WriteLine("Usage: Windows9.Updater.exe --package <path.zip> --target <install-dir> [--sha256 <hex>] [--wait-pid <pid>] [--relaunch <exe>]");
            return 1;
        }

        if (options.TryGetValue("--wait-pid", out var pidStr) && int.TryParse(pidStr, out var pid))
        {
            await WaitForProcessExitAsync(pid, TimeSpan.FromSeconds(30));
        }

        options.TryGetValue("--sha256", out var expectedSha256);

        var applier = new UpdatePackageApplier();
        var result = await applier.ApplyPackageWithRollbackAsync(packagePath, expectedSha256, targetDir);

        Console.WriteLine(result.Message);

        if (options.TryGetValue("--relaunch", out var relaunchExe) && File.Exists(relaunchExe))
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = relaunchExe,
                    WorkingDirectory = Path.GetDirectoryName(relaunchExe) ?? targetDir,
                    UseShellExecute = false
                });
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Failed to relaunch application: {ex.Message}");
            }
        }

        return result.Success ? 0 : 2;
    }

    private static async Task WaitForProcessExitAsync(int pid, TimeSpan timeout)
    {
        var deadline = DateTimeOffset.UtcNow + timeout;
        while (DateTimeOffset.UtcNow < deadline)
        {
            try
            {
                using var proc = Process.GetProcessById(pid);
                if (proc.HasExited) return;
            }
            catch (ArgumentException)
            {
                return; // Process already exited
            }

            await Task.Delay(250);
        }
    }

    private static Dictionary<string, string> ParseArgs(string[] args)
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < args.Length - 1; i++)
        {
            if (args[i].StartsWith("--", StringComparison.Ordinal))
            {
                map[args[i]] = args[i + 1];
                i++;
            }
        }
        return map;
    }
}
