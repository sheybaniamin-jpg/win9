using Windows9.Core.Models;

namespace Windows9.Core.Interfaces;

public interface IApplicationLauncherService
{
    Task<List<ApplicationEntry>> GetAllApplicationsAsync(bool forceRefresh = false, CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> GetPinnedStartApplicationsAsync(CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> GetPinnedTaskbarApplicationsAsync(CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> GetRecentApplicationsAsync(int limit = 8, CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> GetFrequentApplicationsAsync(int limit = 8, CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> SearchApplicationsAsync(string query, CancellationToken cancellationToken = default);
    Task<ApplicationEntry?> AddExecutableShortcutAsync(string executablePath, string? customDisplayName = null, CancellationToken cancellationToken = default);
    Task RemoveCustomShortcutAsync(string appId, CancellationToken cancellationToken = default);
    Task SetPinnedStartAsync(string appId, bool pinned, CancellationToken cancellationToken = default);
    Task ReorderPinnedStartAsync(IReadOnlyList<string> orderedAppIds, CancellationToken cancellationToken = default);
    Task SetPinnedTaskbarAsync(string appId, bool pinned, CancellationToken cancellationToken = default);
    Task<FileOperationResult> LaunchApplicationAsync(ApplicationEntry app, CancellationToken cancellationToken = default);
}

public interface IFileManagerService
{
    FileClipboardState Clipboard { get; }
    Task<List<DriveVolumeInfo>> GetDrivesAsync(CancellationToken cancellationToken = default);
    Task<List<FileSystemItem>> BrowseAsync(string path, FileSortField sortField = FileSortField.Name, bool ascending = true, string? filterText = null, CancellationToken cancellationToken = default);
    Task<List<FileSystemItem>> SearchAsync(string rootPath, string query, int maxResults = 250, CancellationToken cancellationToken = default);
    Task<FilePropertiesInfo?> GetPropertiesAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> CreateFolderAsync(string parentDirectory, string folderName, CancellationToken cancellationToken = default);
    Task<FileOperationResult> CreateTextFileAsync(string parentDirectory, string fileName, string content = "", CancellationToken cancellationToken = default);
    Task<FileOperationResult> RenameAsync(string sourcePath, string newName, CancellationToken cancellationToken = default);
    void SetClipboardCopy(IEnumerable<string> paths);
    void SetClipboardCut(IEnumerable<string> paths);
    Task<List<FileOperationResult>> PasteAsync(string destinationDirectory, CancellationToken cancellationToken = default);
    Task<FileOperationResult> MoveAsync(string sourcePath, string destinationDirectory, CancellationToken cancellationToken = default);
    Task<FileOperationResult> DeleteToRecycleBinAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> OpenFileAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> OpenContainingFolderAsync(string path, CancellationToken cancellationToken = default);
    Task<StorageAnalysisResult> AnalyzeStorageAsync(string folderPath, int oldFileDaysThreshold = 180, IProgress<string>? progress = null, CancellationToken cancellationToken = default);
}

public interface IPerformanceService
{
    IReadOnlyList<double> CpuHistory { get; }
    IReadOnlyList<double> RamHistory { get; }
    Task<PerformanceSnapshot> CollectSnapshotAsync(CancellationToken cancellationToken = default);
    Task<List<StartupEntryInfo>> GetStartupEntriesAsync(CancellationToken cancellationToken = default);
    Task<FileOperationResult> SetUserStartupEntryEnabledAsync(string name, bool enable, CancellationToken cancellationToken = default);
    Task<FileOperationResult> TerminateProcessAsync(int pid, CancellationToken cancellationToken = default);
    Task<SystemDeviceInfo> GetSystemDeviceInfoAsync(CancellationToken cancellationToken = default);
}

public interface IPersonalizationService
{
    IReadOnlyList<string> GetBuiltInWallpapers();
    string ResolveWallpaperFullPath(string wallpaperSetting);
    Task ApplyThemeAsync(ThemeMode theme, CancellationToken cancellationToken = default);
    Task ApplyLanguageAsync(LanguageCode language, CancellationToken cancellationToken = default);
    Task ApplyAccentColorAsync(string hexColor, CancellationToken cancellationToken = default);
    Task ApplyWallpaperAsync(string wallpaperPathOrName, CancellationToken cancellationToken = default);
}

public interface INotificationService
{
    IReadOnlyList<NotificationItem> Notifications { get; }
    int UnreadCount { get; }
    event EventHandler? NotificationsChanged;

    void Publish(string title, string message, NotificationSeverity severity = NotificationSeverity.Info, string source = "Windows 9");
    void MarkAllRead();
    void Dismiss(string notificationId);
    void ClearAll();
}

public interface IUpdateService
{
    Task<UpdateCheckResult> CheckForUpdatesAsync(CancellationToken cancellationToken = default);
    Task<(bool Valid, ReleaseManifest? Manifest, string Error)> ParseAndValidateManifestAsync(string jsonContent);
    Task<(bool Success, string? LocalPackagePath, string Message)> DownloadAndVerifyUpdateAsync(ReleaseManifest manifest, IProgress<UpdateDownloadProgress>? progress = null, CancellationToken cancellationToken = default);
    Task<(bool Success, string ComputedSha256, string Message)> VerifyFileSha256Async(string filePath, string expectedSha256, CancellationToken cancellationToken = default);
    Task<UpdateApplyResult> ApplyLocalUpdatePackageAsync(string packageZipPath, string? expectedSha256, string targetInstallDirectory, CancellationToken cancellationToken = default);
    Task<FileOperationResult> LaunchUpdaterForPackageAsync(string verifiedPackagePath, string targetVersion, int targetBuild, CancellationToken cancellationToken = default);
}
