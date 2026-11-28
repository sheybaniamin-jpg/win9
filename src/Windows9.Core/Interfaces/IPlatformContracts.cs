using Windows9.Core.Models;

namespace Windows9.Core.Interfaces;

public interface IFileSystemPlatform
{
    Task<List<DriveVolumeInfo>> GetDriveVolumesAsync(CancellationToken cancellationToken = default);
    Task<List<FileSystemItem>> ListDirectoryAsync(string path, CancellationToken cancellationToken = default);
    Task<FilePropertiesInfo?> GetPropertiesAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> CreateDirectoryAsync(string parentDirectory, string folderName, CancellationToken cancellationToken = default);
    Task<FileOperationResult> CreateTextFileAsync(string parentDirectory, string fileName, string initialContent = "", CancellationToken cancellationToken = default);
    Task<FileOperationResult> RenameAsync(string sourcePath, string newName, CancellationToken cancellationToken = default);
    Task<FileOperationResult> CopyAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken cancellationToken = default);
    Task<FileOperationResult> MoveAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken cancellationToken = default);
    Task<FileOperationResult> DeleteToRecycleBinAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> OpenWithDefaultAppAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> OpenContainingFolderAsync(string path, CancellationToken cancellationToken = default);
    Task<FileOperationResult> LaunchSettingsUriAsync(string msSettingsUri, CancellationToken cancellationToken = default);
    Task<List<ApplicationEntry>> DiscoverStartMenuApplicationsAsync(CancellationToken cancellationToken = default);
    Task<FileOperationResult> LaunchExecutableAsync(string executablePath, string? arguments = null, string? workingDirectory = null, CancellationToken cancellationToken = default);
}

public interface IProcessPlatform
{
    Task<List<ProcessItemInfo>> GetProcessesAsync(CancellationToken cancellationToken = default);
    bool IsProtectedSystemProcess(int pid, string processName);
    Task<FileOperationResult> TerminateProcessAsync(int pid, CancellationToken cancellationToken = default);
    Task<List<StartupEntryInfo>> GetStartupEntriesAsync(CancellationToken cancellationToken = default);
    Task<FileOperationResult> SetUserStartupEntryEnabledAsync(string entryName, bool enable, CancellationToken cancellationToken = default);
}

public interface IHardwareMonitorPlatform
{
    Task<CpuMetrics> GetCpuMetricsAsync(CancellationToken cancellationToken = default);
    Task<RamMetrics> GetRamMetricsAsync(CancellationToken cancellationToken = default);
    Task<DiskActivityMetrics> GetDiskMetricsAsync(CancellationToken cancellationToken = default);
    Task<GpuMetrics> GetGpuMetricsAsync(CancellationToken cancellationToken = default);
    Task<SystemDeviceInfo> GetSystemDeviceInfoAsync(CancellationToken cancellationToken = default);
}

public interface IWindowInteropPlatform
{
    List<ExternalWindowInfo> GetExternalTopLevelWindows(nint excludeWindowHandle);
    bool ActivateExternalWindow(nint handle);
    bool MinimizeExternalWindow(nint handle);
    Task<byte[]?> CaptureScreenRegionPngAsync(int x, int y, int width, int height, CancellationToken cancellationToken = default);
    Task<byte[]?> CaptureFullScreenPngAsync(CancellationToken cancellationToken = default);
    Task<byte[]?> CaptureWindowPngAsync(nint hwnd, CancellationToken cancellationToken = default);
    (int Width, int Height) GetPrimaryScreenResolution();
}
