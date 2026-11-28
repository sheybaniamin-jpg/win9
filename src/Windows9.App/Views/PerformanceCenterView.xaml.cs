using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows.UI;
using Windows9.App.Helpers;
using Windows9.App.ViewModels;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views;

public sealed partial class PerformanceCenterView : UserControl
{
    public PerformanceCenterViewModel ViewModel { get; }
    private readonly DispatcherTimer _timer = new();
    private bool _isRefreshing;

    public PerformanceCenterView()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<PerformanceCenterViewModel>();

        TopCpuList.ItemsSource = ViewModel.TopCpuProcesses;
        TopRamList.ItemsSource = ViewModel.TopMemoryProcesses;
        DiskVolumesList.ItemsSource = ViewModel.DiskVolumes;
        ProcessesListView.ItemsSource = ViewModel.FilteredProcesses;
        StartupListView.ItemsSource = ViewModel.StartupEntries;
        StorageTypesList.ItemsSource = ViewModel.TypeDistribution;
        LargestFilesList.ItemsSource = ViewModel.LargestFiles;
        RecommendationsList.ItemsSource = ViewModel.Recommendations;

        _timer.Interval = TimeSpan.FromMilliseconds(ViewModel.PollingIntervalMs);
        _timer.Tick += async (_, _) => await RefreshSafeAsync();

        Loaded += async (_, _) =>
        {
            await RefreshSafeAsync();
            await ViewModel.RefreshStartupEntriesAsync();
            _timer.Start();
        };

        Unloaded += (_, _) => _timer.Stop();
    }

    private async Task RefreshSafeAsync()
    {
        if (_isRefreshing) return;
        _isRefreshing = true;
        try
        {
            await ViewModel.RefreshTelemetryAsync();
            BindSnapshotSummary();
        }
        finally
        {
            _isRefreshing = false;
        }
    }

    private void BindSnapshotSummary()
    {
        var s = ViewModel.LatestSnapshot;
        if (s is null) return;

        CpuModelText.Text = s.Cpu.ModelName;
        CpuSummaryText.Text =
            $"Utilization: {s.Cpu.TotalUtilizationPercent:0.0}%  |  Cores: {s.Cpu.PhysicalCoreCount} physical / {s.Cpu.LogicalCoreCount} logical  |  Clock: {FormatHelper.FormatFrequencyMHz(s.Cpu.CurrentFrequencyMHz)} (Max: {FormatHelper.FormatFrequencyMHz(s.Cpu.MaxFrequencyMHz)})";
        CpuChart.UpdateSeries("CPU Utilization History", $"{s.Cpu.TotalUtilizationPercent:0.0}%", ViewModel.CpuHistory, Color.FromArgb(255, 43, 136, 216));

        PerCoreText.Text = s.Cpu.PerCoreUtilizationPercent.Length > 0
            ? string.Join("   ", s.Cpu.PerCoreUtilizationPercent.Select((v, idx) => $"Core {idx}: {v:0.0}%"))
            : "Per-core PDH telemetry unavailable on this host.";

        RamSummaryText.Text = s.Ram.IsAvailable
            ? $"Used: {FormatHelper.FormatBytes(s.Ram.UsedPhysicalBytes)} / {FormatHelper.FormatBytes(s.Ram.TotalPhysicalBytes)} ({s.Ram.UsedPercent:0.1}%)  |  Available: {FormatHelper.FormatBytes(s.Ram.AvailablePhysicalBytes)}"
            : "RAM telemetry unavailable.";
        RamProgress.Value = s.Ram.UsedPercent;
        RamChart.UpdateSeries("Memory Usage History", $"{s.Ram.UsedPercent:0.1}%", ViewModel.RamHistory, Color.FromArgb(255, 16, 137, 62));

        DiskActivityText.Text = s.Disk.IsActivitySupported
            ? $"Active Time: {s.Disk.ActiveTimePercent?.ToString("0.0") ?? "Unavailable"}%  |  Read: {FormatHelper.FormatBytesPerSecond(s.Disk.ReadBytesPerSecond)}  |  Write: {FormatHelper.FormatBytesPerSecond(s.Disk.WriteBytesPerSecond)}"
            : "PhysicalDisk activity counters unavailable; volume capacities below are read directly from Windows storage volumes.";

        GpuNameText.Text = s.Gpu.IsAvailable ? s.Gpu.AdapterName : "GPU telemetry unavailable";
        GpuDetailsText.Text =
            $"Driver Version: {s.Gpu.DriverVersion}\n" +
            $"GPU Utilization: {(s.Gpu.UtilizationPercent.HasValue ? $"{s.Gpu.UtilizationPercent.Value:0.1}%" : "Unavailable")}\n" +
            $"Dedicated Video Memory: {(s.Gpu.DedicatedMemoryBytes.HasValue ? FormatHelper.FormatBytes(s.Gpu.DedicatedMemoryBytes.Value) : "Unavailable")}\n" +
            $"Shared Memory Usage: {(s.Gpu.SharedMemoryBytes.HasValue ? FormatHelper.FormatBytes(s.Gpu.SharedMemoryBytes.Value) : "Unavailable")}\n" +
            $"Temperature: {(s.Gpu.TemperatureCelsius.HasValue ? $"{s.Gpu.TemperatureCelsius.Value:0.0} °C" : "Unavailable (no standard user-mode hardware sensor)")}";
        GpuHonestNoteText.Text = s.Gpu.StatusNote;
    }

    private void OnTabSelected(object sender, RoutedEventArgs e)
    {
        if (sender is not Button btn) return;
        var tab = btn.Tag as string;

        CpuPanel.Visibility = tab == "cpu" ? Visibility.Visible : Visibility.Collapsed;
        RamPanel.Visibility = tab == "ram" ? Visibility.Visible : Visibility.Collapsed;
        DiskPanel.Visibility = tab == "disk" ? Visibility.Visible : Visibility.Collapsed;
        GpuPanel.Visibility = tab == "gpu" ? Visibility.Visible : Visibility.Collapsed;
        ProcessesPanel.Visibility = tab == "processes" ? Visibility.Visible : Visibility.Collapsed;
        StartupPanel.Visibility = tab == "startup" ? Visibility.Visible : Visibility.Collapsed;
        StoragePanel.Visibility = tab == "storage" ? Visibility.Visible : Visibility.Collapsed;
        RecommendationsPanel.Visibility = tab == "recommendations" ? Visibility.Visible : Visibility.Collapsed;
    }

    private async void OnPollingIntervalChanged(object sender, SelectionChangedEventArgs e)
    {
        if (PollingCombo.SelectedItem is ComboBoxItem item && int.TryParse(item.Tag as string, out var ms))
        {
            await ViewModel.SavePollingIntervalAsync(ms);
            _timer.Interval = TimeSpan.FromMilliseconds(ms);
        }
    }

    private void OnProcessFilterChanged(object sender, TextChangedEventArgs e)
    {
        ViewModel.ProcessFilter = ProcessSearchBox.Text;
    }

    private async void OnEndProcessClick(object sender, RoutedEventArgs e)
    {
        if (ProcessesListView.SelectedItem is not ProcessItemInfo proc) return;
        if (proc.IsProtectedSystemProcess)
        {
            await WindowDialogHelper.ShowInfoAsync(XamlRoot, "Protected System Process", $"'{proc.ProcessName}' (PID {proc.ProcessId}) is protected to keep Windows stable and cannot be terminated.");
            return;
        }

        var ok = await WindowDialogHelper.ConfirmAsync(
            XamlRoot,
            "End Process",
            $"Terminate '{proc.ProcessName}' (PID {proc.ProcessId})? Any unsaved data in that application will be lost.",
            "End Process",
            "Cancel");
        if (!ok) return;

        var res = await ViewModel.TerminateProcessAsync(proc);
        if (!res.Success)
        {
            await WindowDialogHelper.ShowInfoAsync(XamlRoot, "Process Manager", res.Message);
        }
    }

    private async void OnRefreshStartupClick(object sender, RoutedEventArgs e) => await ViewModel.RefreshStartupEntriesAsync();

    private async void OnToggleStartupClick(object sender, RoutedEventArgs e)
    {
        if (StartupListView.SelectedItem is not StartupEntryInfo entry) return;
        if (!entry.CanToggleSafely)
        {
            await WindowDialogHelper.ShowInfoAsync(XamlRoot, "Startup Manager", "This entry is system-wide or folder-based and is shown read-only to avoid modifying system settings silently.");
            return;
        }

        var action = entry.IsEnabled ? "Disable" : "Re-enable";
        var ok = await WindowDialogHelper.ConfirmAsync(
            XamlRoot,
            $"{action} Startup Item",
            $"{action} user startup entry '{entry.Name}'? A JSON backup of your HKCU Run entries is saved automatically before making changes.",
            action,
            "Cancel");
        if (!ok) return;

        var res = await ViewModel.ToggleUserStartupAsync(entry, !entry.IsEnabled);
        await WindowDialogHelper.ShowInfoAsync(XamlRoot, "Startup Manager", res.Message);
    }

    private async void OnAnalyzeFolderClick(object sender, RoutedEventArgs e)
    {
        var folder = await WindowDialogHelper.PickFolderAsync();
        if (string.IsNullOrWhiteSpace(folder)) return;

        StorageStatusText.Text = $"Analyzing {folder}...";
        await ViewModel.AnalyzeFolderAsync(folder);
        StorageStatusText.Text = ViewModel.StorageScanStatus;
    }

    private async void OnDeleteAnalyzedFileClick(object sender, RoutedEventArgs e)
    {
        if (LargestFilesList.SelectedItem is not FileSystemItem file) return;
        var ok = await WindowDialogHelper.ConfirmAsync(
            XamlRoot,
            "Confirm Safe Cleanup",
            $"Move '{file.Name}' ({FormatHelper.FormatBytes(file.SizeBytes)}) to the Windows Recycle Bin?",
            "Move to Recycle Bin",
            "Cancel");
        if (!ok) return;

        var res = await ViewModel.SafeDeleteAnalyzedFileAsync(file);
        StorageStatusText.Text = res.Message;
    }
}
