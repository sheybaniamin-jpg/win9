using System.Security.Cryptography;
using System.Text;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.Services.ApplicationLauncher;

public sealed class ApplicationLauncherService : IApplicationLauncherService
{
    private readonly IFileSystemPlatform _fileSystem;
    private readonly ISettingsService _settings;
    private readonly SemaphoreSlim _cacheLock = new(1, 1);
    private List<ApplicationEntry>? _cachedApps;

    public ApplicationLauncherService(IFileSystemPlatform fileSystem, ISettingsService settings)
    {
        _fileSystem = fileSystem;
        _settings = settings;
    }

    public async Task<List<ApplicationEntry>> GetAllApplicationsAsync(bool forceRefresh = false, CancellationToken cancellationToken = default)
    {
        await _cacheLock.WaitAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            if (_cachedApps is not null && !forceRefresh)
            {
                return _cachedApps.ToList();
            }

            var stored = await _settings.LoadStoredApplicationsAsync(cancellationToken).ConfigureAwait(false);
            var storedMap = stored.ToDictionary(a => a.Id, StringComparer.OrdinalIgnoreCase);

            var merged = new Dictionary<string, ApplicationEntry>(StringComparer.OrdinalIgnoreCase);

            // 1. Register genuine built-in Windows 9 applications
            foreach (var builtIn in CreateBuiltInApplications())
            {
                if (storedMap.TryGetValue(builtIn.Id, out var saved))
                {
                    builtIn.IsPinnedStart = saved.IsPinnedStart;
                    builtIn.PinnedOrder = saved.PinnedOrder;
                    builtIn.IsPinnedTaskbar = saved.IsPinnedTaskbar;
                    builtIn.LaunchCount = saved.LaunchCount;
                    builtIn.LastLaunchedUtc = saved.LastLaunchedUtc;
                }
                else
                {
                    await _settings.UpsertApplicationAsync(builtIn, cancellationToken).ConfigureAwait(false);
                }

                merged[builtIn.Id] = builtIn;
            }

            // 2. Discover genuine installed Windows Start Menu programs
            var discovered = await _fileSystem.DiscoverStartMenuApplicationsAsync(cancellationToken).ConfigureAwait(false);
            foreach (var app in discovered)
            {
                if (storedMap.TryGetValue(app.Id, out var saved))
                {
                    app.IsPinnedStart = saved.IsPinnedStart;
                    app.PinnedOrder = saved.PinnedOrder;
                    app.IsPinnedTaskbar = saved.IsPinnedTaskbar;
                    app.LaunchCount = saved.LaunchCount;
                    app.LastLaunchedUtc = saved.LastLaunchedUtc;
                }

                app.TargetExists = File.Exists(app.ExecutablePath);
                merged[app.Id] = app;
            }

            // 3. Preserve user-added custom executable shortcuts and detect missing targets
            foreach (var saved in stored)
            {
                if (merged.ContainsKey(saved.Id)) continue;
                if (saved.IsBuiltIn) continue;

                saved.TargetExists = !string.IsNullOrWhiteSpace(saved.ExecutablePath) && File.Exists(saved.ExecutablePath);
                merged[saved.Id] = saved;
            }

            _cachedApps = merged.Values
                .OrderByDescending(a => a.IsBuiltIn)
                .ThenBy(a => a.DisplayName, StringComparer.CurrentCultureIgnoreCase)
                .ToList();

            return _cachedApps.ToList();
        }
        finally
        {
            _cacheLock.Release();
        }
    }

    public async Task<List<ApplicationEntry>> GetPinnedStartApplicationsAsync(CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        return all.Where(a => a.IsPinnedStart).OrderBy(a => a.PinnedOrder).ThenBy(a => a.DisplayName).ToList();
    }

    public async Task<List<ApplicationEntry>> GetPinnedTaskbarApplicationsAsync(CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        return all.Where(a => a.IsPinnedTaskbar).OrderBy(a => a.PinnedOrder).ThenBy(a => a.DisplayName).ToList();
    }

    public async Task<List<ApplicationEntry>> GetRecentApplicationsAsync(int limit = 8, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        return all.Where(a => a.LastLaunchedUtc.HasValue)
            .OrderByDescending(a => a.LastLaunchedUtc)
            .Take(limit)
            .ToList();
    }

    public async Task<List<ApplicationEntry>> GetFrequentApplicationsAsync(int limit = 8, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        return all.Where(a => a.LaunchCount > 0)
            .OrderByDescending(a => a.LaunchCount)
            .ThenByDescending(a => a.LastLaunchedUtc)
            .Take(limit)
            .ToList();
    }

    public async Task<List<ApplicationEntry>> SearchApplicationsAsync(string query, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        if (string.IsNullOrWhiteSpace(query))
        {
            return all;
        }

        var trimmed = query.Trim();
        return all
            .Where(a =>
                a.DisplayName.Contains(trimmed, StringComparison.CurrentCultureIgnoreCase) ||
                (!string.IsNullOrWhiteSpace(a.Category) && a.Category.Contains(trimmed, StringComparison.CurrentCultureIgnoreCase)) ||
                (!string.IsNullOrWhiteSpace(a.ExecutablePath) && Path.GetFileNameWithoutExtension(a.ExecutablePath).Contains(trimmed, StringComparison.OrdinalIgnoreCase)))
            .OrderByDescending(a => a.DisplayName.StartsWith(trimmed, StringComparison.CurrentCultureIgnoreCase))
            .ThenByDescending(a => a.LaunchCount)
            .ThenBy(a => a.DisplayName, StringComparer.CurrentCultureIgnoreCase)
            .ToList();
    }

    public async Task<ApplicationEntry?> AddExecutableShortcutAsync(string executablePath, string? customDisplayName = null, CancellationToken cancellationToken = default)
    {
        if (!PathValidator.IsValidatedExecutablePath(executablePath))
        {
            return null;
        }

        var fullPath = Path.GetFullPath(executablePath.Trim('"'));
        var displayName = string.IsNullOrWhiteSpace(customDisplayName)
            ? Path.GetFileNameWithoutExtension(fullPath)
            : customDisplayName.Trim();

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant())))[..16];
        var entry = new ApplicationEntry
        {
            Id = $"custom-{hash}",
            DisplayName = displayName,
            ExecutablePath = fullPath,
            WorkingDirectory = Path.GetDirectoryName(fullPath),
            Category = "Custom",
            IconGlyph = "\uE756",
            IsBuiltIn = false,
            IsPinnedStart = true,
            PinnedOrder = 100,
            TargetExists = true
        };

        await _settings.UpsertApplicationAsync(entry, cancellationToken).ConfigureAwait(false);
        _cachedApps = null;
        return entry;
    }

    public async Task RemoveCustomShortcutAsync(string appId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(appId) || appId.StartsWith("builtin-", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        await _settings.DeleteApplicationAsync(appId, cancellationToken).ConfigureAwait(false);
        _cachedApps = null;
    }

    public async Task SetPinnedStartAsync(string appId, bool pinned, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        var app = all.FirstOrDefault(a => a.Id.Equals(appId, StringComparison.OrdinalIgnoreCase));
        if (app is null) return;

        app.IsPinnedStart = pinned;
        if (pinned && app.PinnedOrder <= 0)
        {
            app.PinnedOrder = all.Where(a => a.IsPinnedStart).Select(a => a.PinnedOrder).DefaultIfEmpty(0).Max() + 1;
        }

        await _settings.UpsertApplicationAsync(app, cancellationToken).ConfigureAwait(false);
    }

    public async Task ReorderPinnedStartAsync(IReadOnlyList<string> orderedAppIds, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        var map = all.ToDictionary(a => a.Id, StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < orderedAppIds.Count; i++)
        {
            if (map.TryGetValue(orderedAppIds[i], out var app))
            {
                app.IsPinnedStart = true;
                app.PinnedOrder = i + 1;
                await _settings.UpsertApplicationAsync(app, cancellationToken).ConfigureAwait(false);
            }
        }
    }

    public async Task SetPinnedTaskbarAsync(string appId, bool pinned, CancellationToken cancellationToken = default)
    {
        var all = await GetAllApplicationsAsync(false, cancellationToken).ConfigureAwait(false);
        var app = all.FirstOrDefault(a => a.Id.Equals(appId, StringComparison.OrdinalIgnoreCase));
        if (app is null) return;

        app.IsPinnedTaskbar = pinned;
        await _settings.UpsertApplicationAsync(app, cancellationToken).ConfigureAwait(false);
    }

    public async Task<FileOperationResult> LaunchApplicationAsync(ApplicationEntry app, CancellationToken cancellationToken = default)
    {
        if (app.IsBuiltIn)
        {
            await RecordLaunchAsync(app, cancellationToken).ConfigureAwait(false);
            return FileOperationResult.Ok("Built-in application launch recorded.", app.BuiltInAppKey);
        }

        if (!File.Exists(app.ExecutablePath))
        {
            app.TargetExists = false;
            return FileOperationResult.Fail($"Application target not found: {app.ExecutablePath}");
        }

        var result = await _fileSystem.LaunchExecutableAsync(app.ExecutablePath, app.Arguments, app.WorkingDirectory, cancellationToken).ConfigureAwait(false);
        if (result.Success)
        {
            await RecordLaunchAsync(app, cancellationToken).ConfigureAwait(false);
        }

        return result;
    }

    private async Task RecordLaunchAsync(ApplicationEntry app, CancellationToken cancellationToken)
    {
        if (!_settings.Current.SaveAppLaunchHistory)
        {
            return;
        }

        app.LaunchCount++;
        app.LastLaunchedUtc = DateTimeOffset.UtcNow;
        await _settings.UpsertApplicationAsync(app, cancellationToken).ConfigureAwait(false);
    }

    public static List<ApplicationEntry> CreateBuiltInApplications() =>
    [
        new() { Id = "builtin-fileexplorer", DisplayName = "File Explorer", BuiltInAppKey = nameof(BuiltInAppId.FileExplorer), IconGlyph = "\uEC50", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 1, IsPinnedTaskbar = true },
        new() { Id = "builtin-performance", DisplayName = "Performance Center", BuiltInAppKey = nameof(BuiltInAppId.PerformanceCenter), IconGlyph = "\uE9D9", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 2, IsPinnedTaskbar = true },
        new() { Id = "builtin-settings", DisplayName = "Settings", BuiltInAppKey = nameof(BuiltInAppId.Settings), IconGlyph = "\uE713", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 3, IsPinnedTaskbar = true },
        new() { Id = "builtin-notepad", DisplayName = "Notepad", BuiltInAppKey = nameof(BuiltInAppId.Notepad), IconGlyph = "\uE70B", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 4, IsPinnedTaskbar = true },
        new() { Id = "builtin-calculator", DisplayName = "Calculator", BuiltInAppKey = nameof(BuiltInAppId.Calculator), IconGlyph = "\uE8EF", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 5, IsPinnedTaskbar = false },
        new() { Id = "builtin-paint", DisplayName = "Paint", BuiltInAppKey = nameof(BuiltInAppId.Paint), IconGlyph = "\uE790", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 6, IsPinnedTaskbar = false },
        new() { Id = "builtin-calendar", DisplayName = "Calendar", BuiltInAppKey = nameof(BuiltInAppId.Calendar), IconGlyph = "\uE787", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 7, IsPinnedTaskbar = false },
        new() { Id = "builtin-clock", DisplayName = "Clock", BuiltInAppKey = nameof(BuiltInAppId.Clock), IconGlyph = "\uE823", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 8, IsPinnedTaskbar = false },
        new() { Id = "builtin-screenshot", DisplayName = "Screenshot Tool", BuiltInAppKey = nameof(BuiltInAppId.ScreenshotTool), IconGlyph = "\uE722", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 9, IsPinnedTaskbar = false },
        new() { Id = "builtin-sysinfo", DisplayName = "System Information", BuiltInAppKey = nameof(BuiltInAppId.SystemInfo), IconGlyph = "\uE946", Category = "Windows 9", IsBuiltIn = true, IsPinnedStart = true, PinnedOrder = 10, IsPinnedTaskbar = false }
    ];
}
