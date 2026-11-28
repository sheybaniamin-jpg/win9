using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.ViewModels;

public sealed class PerformanceCenterViewModel : ObservableObject
{
    private readonly IPerformanceService _performance;
    private readonly IFileManagerService _fileManager;
    private readonly ISettingsService _settings;

    private PerformanceSnapshot? _latestSnapshot;
    private StorageAnalysisResult? _storageAnalysis;
    private string _processFilter = string.Empty;
    private string _storageScanStatus = string.Empty;
    private bool _isAnalyzingStorage;
    private int _pollingIntervalMs;

    public PerformanceCenterViewModel(
        IPerformanceService performance,
        IFileManagerService fileManager,
        ISettingsService settings)
    {
        _performance = performance;
        _fileManager = fileManager;
        _settings = settings;
        _pollingIntervalMs = settings.Current.PerformancePollingIntervalMs;
    }

    public ObservableCollection<ProcessItemInfo> FilteredProcesses { get; } = [];
    public ObservableCollection<ProcessItemInfo> TopCpuProcesses { get; } = [];
    public ObservableCollection<ProcessItemInfo> TopMemoryProcesses { get; } = [];
    public ObservableCollection<DriveVolumeInfo> DiskVolumes { get; } = [];
    public ObservableCollection<StartupEntryInfo> StartupEntries { get; } = [];
    public ObservableCollection<PerformanceRecommendation> Recommendations { get; } = [];
    public ObservableCollection<FileSystemItem> LargestFiles { get; } = [];
    public ObservableCollection<FileSystemItem> LargestFolders { get; } = [];
    public ObservableCollection<FileSystemItem> OldFiles { get; } = [];
    public ObservableCollection<StorageCategoryStat> TypeDistribution { get; } = [];

    public IReadOnlyList<double> CpuHistory => _performance.CpuHistory;
    public IReadOnlyList<double> RamHistory => _performance.RamHistory;

    public PerformanceSnapshot? LatestSnapshot
    {
        get => _latestSnapshot;
        private set => SetProperty(ref _latestSnapshot, value);
    }

    public StorageAnalysisResult? StorageAnalysis
    {
        get => _storageAnalysis;
        private set => SetProperty(ref _storageAnalysis, value);
    }

    public string ProcessFilter
    {
        get => _processFilter;
        set
        {
            if (SetProperty(ref _processFilter, value))
            {
                ApplyProcessFilter();
            }
        }
    }

    public string StorageScanStatus
    {
        get => _storageScanStatus;
        set => SetProperty(ref _storageScanStatus, value);
    }

    public bool IsAnalyzingStorage
    {
        get => _isAnalyzingStorage;
        set => SetProperty(ref _isAnalyzingStorage, value);
    }

    public int PollingIntervalMs
    {
        get => _pollingIntervalMs;
        set => SetProperty(ref _pollingIntervalMs, Math.Clamp(value, 1000, 10000));
    }

    public async Task RefreshTelemetryAsync(CancellationToken ct = default)
    {
        var snapshot = await _performance.CollectSnapshotAsync(ct);
        LatestSnapshot = snapshot;

        Replace(TopCpuProcesses, snapshot.TopCpuProcesses);
        Replace(TopMemoryProcesses, snapshot.TopMemoryProcesses);
        Replace(DiskVolumes, snapshot.Disk.Volumes);
        Replace(Recommendations, snapshot.Recommendations);
        ApplyProcessFilter();
    }

    public async Task RefreshStartupEntriesAsync()
    {
        var items = await _performance.GetStartupEntriesAsync();
        Replace(StartupEntries, items);
    }

    public async Task<FileOperationResult> TerminateProcessAsync(ProcessItemInfo proc)
    {
        var res = await _performance.TerminateProcessAsync(proc.ProcessId);
        if (res.Success)
        {
            await RefreshTelemetryAsync();
        }
        return res;
    }

    public async Task<FileOperationResult> ToggleUserStartupAsync(StartupEntryInfo entry, bool enable)
    {
        var res = await _performance.SetUserStartupEntryEnabledAsync(entry.Name, enable);
        await RefreshStartupEntriesAsync();
        return res;
    }

    public async Task AnalyzeFolderAsync(string folderPath, CancellationToken ct = default)
    {
        IsAnalyzingStorage = true;
        StorageScanStatus = $"Scanning {folderPath}...";
        try
        {
            var progress = new Progress<string>(dir => StorageScanStatus = $"Scanning: {dir}");
            var result = await _fileManager.AnalyzeStorageAsync(folderPath, 180, progress, ct);
            StorageAnalysis = result;

            Replace(LargestFiles, result.LargestFiles);
            Replace(LargestFolders, result.LargestFolders);
            Replace(OldFiles, result.OldFiles);
            Replace(TypeDistribution, result.TypeDistribution);

            StorageScanStatus = $"Scanned {result.TotalFiles:N0} files in {result.TotalFolders:N0} folders ({FormatHelper.FormatBytes(result.TotalScannedBytes)}).";
        }
        finally
        {
            IsAnalyzingStorage = false;
        }
    }

    public async Task<FileOperationResult> SafeDeleteAnalyzedFileAsync(FileSystemItem file)
    {
        var res = await _fileManager.DeleteToRecycleBinAsync(file.FullPath);
        if (res.Success)
        {
            LargestFiles.Remove(file);
            OldFiles.Remove(file);
        }
        return res;
    }

    public async Task SavePollingIntervalAsync(int intervalMs)
    {
        PollingIntervalMs = intervalMs;
        var prefs = _settings.Current;
        prefs.PerformancePollingIntervalMs = PollingIntervalMs;
        await _settings.SavePreferencesAsync(prefs);
    }

    private void ApplyProcessFilter()
    {
        if (LatestSnapshot is null) return;
        IEnumerable<ProcessItemInfo> source = LatestSnapshot.Processes;
        if (!string.IsNullOrWhiteSpace(ProcessFilter))
        {
            var q = ProcessFilter.Trim();
            source = source.Where(p =>
                p.ProcessName.Contains(q, StringComparison.OrdinalIgnoreCase) ||
                p.ProcessId.ToString().Contains(q, StringComparison.OrdinalIgnoreCase) ||
                p.WindowTitle.Contains(q, StringComparison.OrdinalIgnoreCase));
        }

        Replace(FilteredProcesses, source.Take(150));
    }

    private static void Replace<T>(ObservableCollection<T> target, IEnumerable<T> items)
    {
        target.Clear();
        foreach (var item in items) target.Add(item);
    }
}
