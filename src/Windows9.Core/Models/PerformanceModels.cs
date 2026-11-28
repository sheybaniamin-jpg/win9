namespace Windows9.Core.Models;

public sealed class CpuMetrics
{
    public string ModelName { get; set; } = "Unavailable";
    public int LogicalCoreCount { get; set; }
    public int PhysicalCoreCount { get; set; }
    public double TotalUtilizationPercent { get; set; }
    public double[] PerCoreUtilizationPercent { get; set; } = [];
    public double? CurrentFrequencyMHz { get; set; }
    public double? MaxFrequencyMHz { get; set; }
    public bool IsAvailable { get; set; } = true;
}

public sealed class RamMetrics
{
    public long TotalPhysicalBytes { get; set; }
    public long AvailablePhysicalBytes { get; set; }
    public long UsedPhysicalBytes => Math.Max(0, TotalPhysicalBytes - AvailablePhysicalBytes);
    public double UsedPercent => TotalPhysicalBytes > 0
        ? Math.Round((double)UsedPhysicalBytes / TotalPhysicalBytes * 100.0, 1)
        : 0;
    public bool IsAvailable { get; set; } = true;
}

public sealed class DiskActivityMetrics
{
    public List<DriveVolumeInfo> Volumes { get; set; } = [];
    public double? ActiveTimePercent { get; set; }
    public double? ReadBytesPerSecond { get; set; }
    public double? WriteBytesPerSecond { get; set; }
    public bool IsActivitySupported { get; set; }
}

public sealed class GpuMetrics
{
    public string AdapterName { get; set; } = "Unavailable";
    public string DriverVersion { get; set; } = "Unavailable";
    public double? UtilizationPercent { get; set; }
    public long? DedicatedMemoryBytes { get; set; }
    public long? SharedMemoryBytes { get; set; }
    public double? TemperatureCelsius { get; set; }
    public bool IsAvailable { get; set; }
    public string StatusNote { get; set; } = string.Empty;
}

public sealed class ProcessItemInfo
{
    public int ProcessId { get; set; }
    public string ProcessName { get; set; } = string.Empty;
    public string WindowTitle { get; set; } = string.Empty;
    public double CpuPercent { get; set; }
    public string CpuPercentDisplay => $"{CpuPercent:0.0}%";
    public long WorkingSetBytes { get; set; }
    public string FormattedWorkingSet => Utilities.FormatHelper.FormatBytes(WorkingSetBytes);
    public string Status { get; set; } = "Running";
    public bool IsProtectedSystemProcess { get; set; }
    public string? ExecutablePath { get; set; }
}

public sealed class StartupEntryInfo
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Command { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public bool IsUserScope { get; set; }
    public bool IsEnabled { get; set; } = true;
    public bool CanToggleSafely { get; set; }
}

public sealed class PerformanceRecommendation
{
    public string Id { get; set; } = string.Empty;
    public string TitleKey { get; set; } = string.Empty;
    public string TitleFallback { get; set; } = string.Empty;
    public string DetailMessage { get; set; } = string.Empty;
    public string EvidenceSummary { get; set; } = string.Empty;
    public NotificationSeverity Severity { get; set; } = NotificationSeverity.Info;
}

public sealed class PerformanceSnapshot
{
    public DateTimeOffset TimestampUtc { get; set; } = DateTimeOffset.UtcNow;
    public CpuMetrics Cpu { get; set; } = new();
    public RamMetrics Ram { get; set; } = new();
    public DiskActivityMetrics Disk { get; set; } = new();
    public GpuMetrics Gpu { get; set; } = new();
    public List<ProcessItemInfo> Processes { get; set; } = [];
    public List<ProcessItemInfo> TopCpuProcesses { get; set; } = [];
    public List<ProcessItemInfo> TopMemoryProcesses { get; set; } = [];
    public List<PerformanceRecommendation> Recommendations { get; set; } = [];
}

public sealed class SystemDeviceInfo
{
    public string DeviceName { get; set; } = Environment.MachineName;
    public string UserName { get; set; } = Environment.UserName;
    public string HostOsVersion { get; set; } = Environment.OSVersion.VersionString;
    public string HostOsCaption { get; set; } = "Windows";
    public string OsArchitecture { get; set; } = System.Runtime.InteropServices.RuntimeInformation.OSArchitecture.ToString();
    public string ProcessorName { get; set; } = "Unavailable";
    public int LogicalProcessors { get; set; } = Environment.ProcessorCount;
    public long TotalRamBytes { get; set; }
    public string GpuSummary { get; set; } = "Unavailable";
    public string SystemManufacturer { get; set; } = "Unavailable";
    public string SystemModel { get; set; } = "Unavailable";
    public string BiosVersion { get; set; } = "Unavailable";
    public string DotNetRuntime { get; set; } = System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription;
    public TimeSpan SystemUptime { get; set; } = TimeSpan.FromMilliseconds(Environment.TickCount64);
}
