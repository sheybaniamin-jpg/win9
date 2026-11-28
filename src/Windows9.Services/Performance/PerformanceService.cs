using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.Services.Performance;

public sealed class PerformanceService : IPerformanceService
{
    private const int MaxHistorySamples = 60;
    private readonly IHardwareMonitorPlatform _hardware;
    private readonly IProcessPlatform _processes;
    private readonly Queue<double> _cpuHistory = new(MaxHistorySamples);
    private readonly Queue<double> _ramHistory = new(MaxHistorySamples);
    private readonly object _historyLock = new();

    public PerformanceService(IHardwareMonitorPlatform hardware, IProcessPlatform processes)
    {
        _hardware = hardware;
        _processes = processes;
    }

    public IReadOnlyList<double> CpuHistory
    {
        get { lock (_historyLock) return _cpuHistory.ToArray(); }
    }

    public IReadOnlyList<double> RamHistory
    {
        get { lock (_historyLock) return _ramHistory.ToArray(); }
    }

    public async Task<PerformanceSnapshot> CollectSnapshotAsync(CancellationToken cancellationToken = default)
    {
        var cpuTask = _hardware.GetCpuMetricsAsync(cancellationToken);
        var ramTask = _hardware.GetRamMetricsAsync(cancellationToken);
        var diskTask = _hardware.GetDiskMetricsAsync(cancellationToken);
        var gpuTask = _hardware.GetGpuMetricsAsync(cancellationToken);
        var procTask = _processes.GetProcessesAsync(cancellationToken);
        var startupTask = _processes.GetStartupEntriesAsync(cancellationToken);

        await Task.WhenAll(cpuTask, ramTask, diskTask, gpuTask, procTask, startupTask).ConfigureAwait(false);

        var cpu = await cpuTask;
        var ram = await ramTask;
        var disk = await diskTask;
        var gpu = await gpuTask;
        var procs = await procTask;
        var startup = await startupTask;

        lock (_historyLock)
        {
            if (_cpuHistory.Count >= MaxHistorySamples) _cpuHistory.Dequeue();
            _cpuHistory.Enqueue(cpu.TotalUtilizationPercent);

            if (_ramHistory.Count >= MaxHistorySamples) _ramHistory.Dequeue();
            _ramHistory.Enqueue(ram.UsedPercent);
        }

        var topCpu = procs.OrderByDescending(p => p.CpuPercent).ThenByDescending(p => p.WorkingSetBytes).Take(10).ToList();
        var topRam = procs.OrderByDescending(p => p.WorkingSetBytes).Take(10).ToList();
        var recommendations = BuildEvidenceBasedRecommendations(cpu, ram, disk, topCpu, topRam, startup);

        return new PerformanceSnapshot
        {
            TimestampUtc = DateTimeOffset.UtcNow,
            Cpu = cpu,
            Ram = ram,
            Disk = disk,
            Gpu = gpu,
            Processes = procs.OrderByDescending(p => p.WorkingSetBytes).ToList(),
            TopCpuProcesses = topCpu,
            TopMemoryProcesses = topRam,
            Recommendations = recommendations
        };
    }

    public Task<List<StartupEntryInfo>> GetStartupEntriesAsync(CancellationToken cancellationToken = default) =>
        _processes.GetStartupEntriesAsync(cancellationToken);

    public Task<FileOperationResult> SetUserStartupEntryEnabledAsync(string name, bool enable, CancellationToken cancellationToken = default) =>
        _processes.SetUserStartupEntryEnabledAsync(name, enable, cancellationToken);

    public Task<FileOperationResult> TerminateProcessAsync(int pid, CancellationToken cancellationToken = default) =>
        _processes.TerminateProcessAsync(pid, cancellationToken);

    public Task<SystemDeviceInfo> GetSystemDeviceInfoAsync(CancellationToken cancellationToken = default) =>
        _hardware.GetSystemDeviceInfoAsync(cancellationToken);

    /// <summary>
    /// Produces strictly evidence-based recommendations derived solely from measured metrics.
    /// Zero fake optimization scores, zero synthetic speedup percentages, zero RAM cleaner gimmicks.
    /// </summary>
    public static List<PerformanceRecommendation> BuildEvidenceBasedRecommendations(
        CpuMetrics cpu,
        RamMetrics ram,
        DiskActivityMetrics disk,
        IReadOnlyList<ProcessItemInfo> topCpu,
        IReadOnlyList<ProcessItemInfo> topRam,
        IReadOnlyList<StartupEntryInfo> startupEntries)
    {
        var recs = new List<PerformanceRecommendation>();

        if (ram.IsAvailable && ram.UsedPercent >= 85.0)
        {
            var topMemProc = topRam.FirstOrDefault();
            var culprit = topMemProc is not null
                ? $"{topMemProc.ProcessName} ({FormatHelper.FormatBytes(topMemProc.WorkingSetBytes)})"
                : "active background workloads";

            recs.Add(new PerformanceRecommendation
            {
                Id = "high-memory-pressure",
                TitleFallback = "High Physical Memory Pressure Detected",
                DetailMessage = $"Memory utilization is {ram.UsedPercent:0.0}% ({FormatHelper.FormatBytes(ram.AvailablePhysicalBytes)} free). Review heavy processes such as {culprit} and close unneeded applications.",
                EvidenceSummary = $"RAM {ram.UsedPercent:0.0}% used ({FormatHelper.FormatBytes(ram.UsedPhysicalBytes)} / {FormatHelper.FormatBytes(ram.TotalPhysicalBytes)})",
                Severity = NotificationSeverity.Warning
            });
        }

        if (cpu.IsAvailable && cpu.TotalUtilizationPercent >= 85.0)
        {
            var topProc = topCpu.FirstOrDefault();
            var culprit = topProc is not null ? $"{topProc.ProcessName} ({topProc.CpuPercent:0.0}% CPU)" : "multiple active threads";
            recs.Add(new PerformanceRecommendation
            {
                Id = "high-cpu-load",
                TitleFallback = "Sustained High CPU Load",
                DetailMessage = $"CPU utilization is currently {cpu.TotalUtilizationPercent:0.0}%. Highest consumer: {culprit}. Inspect the Processes tab if this workload is unexpected.",
                EvidenceSummary = $"CPU {cpu.TotalUtilizationPercent:0.0}% across {cpu.LogicalCoreCount} logical processors",
                Severity = NotificationSeverity.Warning
            });
        }

        foreach (var vol in disk.Volumes.Where(v => v.IsReady && v.TotalBytes > 0))
        {
            var freePercent = 100.0 - vol.UsedPercent;
            if (freePercent <= 12.0)
            {
                recs.Add(new PerformanceRecommendation
                {
                    Id = $"low-disk-{vol.Name.TrimEnd('\\')}",
                    TitleFallback = $"Low Free Storage on Volume {vol.Name.TrimEnd('\\')}",
                    DetailMessage = $"Only {FormatHelper.FormatBytes(vol.AvailableFreeBytes)} ({freePercent:0.1}%) remains free on {vol.DisplayTitle}. Low free space can slow SSD wear-leveling and Windows paging. Use Storage Analyzer to review large or old files.",
                    EvidenceSummary = $"{vol.Name.TrimEnd('\\')} is {vol.UsedPercent:0.1}% full",
                    Severity = freePercent <= 5.0 ? NotificationSeverity.Error : NotificationSeverity.Warning
                });
            }
        }

        var enabledStartupCount = startupEntries.Count(s => s.IsEnabled);
        if (enabledStartupCount >= 12)
        {
            recs.Add(new PerformanceRecommendation
            {
                Id = "many-startup-entries",
                TitleFallback = "High Number of Enabled Startup Programs",
                DetailMessage = $"{enabledStartupCount} programs are configured to run at sign-in. Inspect the Startup Manager tab and disable user-level items you do not need immediately after login.",
                EvidenceSummary = $"{enabledStartupCount} active startup entries detected",
                Severity = NotificationSeverity.Info
            });
        }

        if (recs.Count == 0)
        {
            recs.Add(new PerformanceRecommendation
            {
                Id = "healthy-baseline",
                TitleFallback = "System Telemetry Within Normal Operating Ranges",
                DetailMessage = "Measured CPU, RAM, storage headroom, and startup entry counts show no immediate bottlenecks.",
                EvidenceSummary = $"CPU {cpu.TotalUtilizationPercent:0.0}% · RAM {ram.UsedPercent:0.0}% · {enabledStartupCount} startup items",
                Severity = NotificationSeverity.Success
            });
        }

        return recs;
    }
}
