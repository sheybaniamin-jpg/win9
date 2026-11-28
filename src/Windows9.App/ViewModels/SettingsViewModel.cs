using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.ViewModels;

public sealed class SettingsViewModel : ObservableObject
{
    private readonly ISettingsService _settings;
    private readonly IPersonalizationService _personalization;
    private readonly IUpdateService _updates;
    private readonly IDatabaseService _database;
    private readonly IFileSystemPlatform _fileSystem;
    private readonly IApplicationLauncherService _launcher;

    private UpdateCheckResult? _lastUpdateCheck;
    private double _downloadProgress;
    private string _updateStatusText = string.Empty;
    private bool _isBusyUpdating;
    private string? _verifiedDownloadedPackagePath;

    public SettingsViewModel(
        ISettingsService settings,
        IPersonalizationService personalization,
        IUpdateService updates,
        IDatabaseService database,
        IFileSystemPlatform fileSystem,
        IApplicationLauncherService launcher)
    {
        _settings = settings;
        _personalization = personalization;
        _updates = updates;
        _database = database;
        _fileSystem = fileSystem;
        _launcher = launcher;
    }

    public UserPreferences Preferences => _settings.Current;
    public string ProductVersionLabel => ProductInfo.FullVersionDisplay;
    public IReadOnlyList<string> BuiltInWallpapers => _personalization.GetBuiltInWallpapers();

    public ObservableCollection<UpdateHistoryEntry> UpdateHistory { get; } = [];
    public ObservableCollection<ApplicationEntry> InstalledApps { get; } = [];

    public UpdateCheckResult? LastUpdateCheck
    {
        get => _lastUpdateCheck;
        private set => SetProperty(ref _lastUpdateCheck, value);
    }

    public double DownloadProgress
    {
        get => _downloadProgress;
        set => SetProperty(ref _downloadProgress, value);
    }

    public string UpdateStatusText
    {
        get => _updateStatusText;
        set => SetProperty(ref _updateStatusText, value);
    }

    public bool IsBusyUpdating
    {
        get => _isBusyUpdating;
        set => SetProperty(ref _isBusyUpdating, value);
    }

    public string? VerifiedDownloadedPackagePath
    {
        get => _verifiedDownloadedPackagePath;
        private set => SetProperty(ref _verifiedDownloadedPackagePath, value);
    }

    public async Task LoadAsync()
    {
        var history = await _settings.LoadUpdateHistoryAsync();
        UpdateHistory.Clear();
        foreach (var h in history) UpdateHistory.Add(h);

        var apps = await _launcher.GetAllApplicationsAsync();
        InstalledApps.Clear();
        foreach (var a in apps) InstalledApps.Add(a);
    }

    public Task SavePreferencesAsync() => _settings.SavePreferencesAsync(_settings.Current);
    public Task ApplyThemeAsync(ThemeMode mode) => _personalization.ApplyThemeAsync(mode);
    public Task ApplyLanguageAsync(LanguageCode lang) => _personalization.ApplyLanguageAsync(lang);
    public Task ApplyWallpaperAsync(string wallpaper) => _personalization.ApplyWallpaperAsync(wallpaper);
    public Task ApplyAccentAsync(string hex) => _personalization.ApplyAccentColorAsync(hex);
    public Task<FileOperationResult> OpenHostWindowsSettingsAsync(string uri) => _fileSystem.LaunchSettingsUriAsync(uri);
    public Task<string> BackupDatabaseAsync(string destinationPath) => _database.CreateBackupAsync(destinationPath);
    public Task RestoreDatabaseAsync(string sourceBackupPath) => _database.RestoreFromBackupAsync(sourceBackupPath);

    public async Task CheckForUpdatesAsync()
    {
        IsBusyUpdating = true;
        VerifiedDownloadedPackagePath = null;
        try
        {
            var result = await _updates.CheckForUpdatesAsync();
            LastUpdateCheck = result;
            UpdateStatusText = result.Message;
        }
        finally
        {
            IsBusyUpdating = false;
        }
    }

    public async Task DownloadAvailableUpdateAsync()
    {
        if (LastUpdateCheck?.Manifest is null) return;
        IsBusyUpdating = true;
        DownloadProgress = 0;
        try
        {
            var progress = new Progress<UpdateDownloadProgress>(p =>
            {
                DownloadProgress = p.ProgressPercent;
                UpdateStatusText = $"{p.StatusMessage} ({p.ProgressPercent:0.0}%)";
            });

            var (ok, path, msg) = await _updates.DownloadAndVerifyUpdateAsync(LastUpdateCheck.Manifest, progress);
            UpdateStatusText = msg;
            if (ok)
            {
                VerifiedDownloadedPackagePath = path;
                DownloadProgress = 100;
            }
            await LoadAsync();
        }
        finally
        {
            IsBusyUpdating = false;
        }
    }

    public async Task<FileOperationResult> LaunchUpdaterAsync(string packagePath, string version, int build)
    {
        var res = await _updates.LaunchUpdaterForPackageAsync(packagePath, version, build);
        UpdateStatusText = res.Message;
        await LoadAsync();
        return res;
    }

    public async Task<(bool Ok, string Message)> VerifyLocalPackageAsync(string zipPath, string? optionalSha256)
    {
        if (string.IsNullOrWhiteSpace(optionalSha256))
        {
            VerifiedDownloadedPackagePath = zipPath;
            UpdateStatusText = $"Local package selected: {System.IO.Path.GetFileName(zipPath)}";
            return (true, UpdateStatusText);
        }

        var (ok, _, msg) = await _updates.VerifyFileSha256Async(zipPath, optionalSha256);
        UpdateStatusText = msg;
        if (ok) VerifiedDownloadedPackagePath = zipPath;
        return (ok, msg);
    }
}
