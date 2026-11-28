using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Services.Performance;
using Xunit;

namespace Performance.Tests;

public sealed class PerformanceServiceTests
{
    [Fact]
    public async Task CollectSnapshot_PopulatesTelemetryPreservesUnavailableGpuFieldsAndCapsHistory()
    {
        var hw = new StubHardwarePlatform();
        var proc = new StubProcessPlatform();
        var service = new PerformanceService(hw, proc);

        PerformanceSnapshot? last = null;
        for (var i = 0; i < 65; i++)
        {
            last = await service.CollectSnapshotAsync();
        }

        Assert.NotNull(last);
        Assert.Equal(60, service.CpuHistory.Count);
        Assert.Equal(60, service.RamHistory.Count);
        Assert.Equal("Intel Core i7 Test CPU", last!.Cpu.ModelName);
        Assert.Equal(50.0, last.Ram.UsedPercent);
        Assert.Null(last.Gpu.TemperatureCelsius); // Never fabricated when unavailable
        Assert.NotEmpty(last.Disk.Volumes);
    }

    [Fact]
    public void EvidenceBasedRecommendations_ProducesHonestAlertsWithoutFakeScores()
    {
        var cpu = new CpuMetrics { TotalUtilizationPercent = 91.5, LogicalCoreCount = 16, IsAvailable = true };
        var ram = new RamMetrics { TotalPhysicalBytes = 16L * 1024 * 1024 * 1024, AvailablePhysicalBytes = 1L * 1024 * 1024 * 1024, IsAvailable = true };
        var disk = new DiskActivityMetrics
        {
            Volumes = [new DriveVolumeInfo { Name = "C:\\", TotalBytes = 500_000_000_000, AvailableFreeBytes = 20_000_000_000, IsReady = true }]
        };
        var procs = new List<ProcessItemInfo>
        {
            new() { ProcessId = 1234, ProcessName = "HeavyApp", CpuPercent = 64.0, WorkingSetBytes = 8L * 1024 * 1024 * 1024 }
        };
        var startup = Enumerable.Range(1, 14)
            .Select(i => new StartupEntryInfo { Name = $"App{i}", IsEnabled = true, IsUserScope = true })
            .ToList();

        var recs = PerformanceService.BuildEvidenceBasedRecommendations(cpu, ram, disk, procs, procs, startup);

        Assert.Contains(recs, r => r.Id == "high-memory-pressure");
        Assert.Contains(recs, r => r.Id == "high-cpu-load");
        Assert.Contains(recs, r => r.Id == "low-disk-C:");
        Assert.Contains(recs, r => r.Id == "many-startup-entries");
    }

    [Fact]
    public async Task TerminateProcess_RefusesProtectedSystemProcesses()
    {
        var service = new PerformanceService(new StubHardwarePlatform(), new StubProcessPlatform());
        var res = await service.TerminateProcessAsync(4);
        Assert.False(res.Success);
    }

    private sealed class StubHardwarePlatform : IHardwareMonitorPlatform
    {
        public Task<CpuMetrics> GetCpuMetricsAsync(CancellationToken ct = default) =>
            Task.FromResult(new CpuMetrics { ModelName = "Intel Core i7 Test CPU", LogicalCoreCount = 8, PhysicalCoreCount = 4, TotalUtilizationPercent = 32.5, PerCoreUtilizationPercent = [30, 35, 25, 40], IsAvailable = true });

        public Task<RamMetrics> GetRamMetricsAsync(CancellationToken ct = default) =>
            Task.FromResult(new RamMetrics { TotalPhysicalBytes = 16L * 1024 * 1024 * 1024, AvailablePhysicalBytes = 8L * 1024 * 1024 * 1024, IsAvailable = true });

        public Task<DiskActivityMetrics> GetDiskMetricsAsync(CancellationToken ct = default) =>
            Task.FromResult(new DiskActivityMetrics { Volumes = [new DriveVolumeInfo { Name = "C:\\", TotalBytes = 1_000_000_000_000, AvailableFreeBytes = 500_000_000_000, IsReady = true }], IsActivitySupported = true, ActiveTimePercent = 4.2 });

        public Task<GpuMetrics> GetGpuMetricsAsync(CancellationToken ct = default) =>
            Task.FromResult(new GpuMetrics { AdapterName = "Test GPU", DriverVersion = "32.0.1", DedicatedMemoryBytes = 8L * 1024 * 1024 * 1024, TemperatureCelsius = null, IsAvailable = true });

        public Task<SystemDeviceInfo> GetSystemDeviceInfoAsync(CancellationToken ct = default) =>
            Task.FromResult(new SystemDeviceInfo { DeviceName = "TEST-PC", ProcessorName = "Intel Core i7 Test CPU", LogicalProcessors = 8, TotalRamBytes = 16L * 1024 * 1024 * 1024 });
    }

    private sealed class StubProcessPlatform : IProcessPlatform
    {
        public bool IsProtectedSystemProcess(int pid, string processName) => pid <= 4 || processName.Equals("System", StringComparison.OrdinalIgnoreCase);

        public Task<List<ProcessItemInfo>> GetProcessesAsync(CancellationToken ct = default) =>
            Task.FromResult(new List<ProcessItemInfo>
            {
                new() { ProcessId = 4, ProcessName = "System", CpuPercent = 1.2, WorkingSetBytes = 50_000_000, IsProtectedSystemProcess = true },
                new() { ProcessId = 2000, ProcessName = "Code", CpuPercent = 12.0, WorkingSetBytes = 900_000_000, IsProtectedSystemProcess = false }
            });

        public Task<FileOperationResult> TerminateProcessAsync(int pid, CancellationToken ct = default) =>
            Task.FromResult(pid <= 4 ? FileOperationResult.Fail("Protected process") : FileOperationResult.Ok("Terminated"));

        public Task<List<StartupEntryInfo>> GetStartupEntriesAsync(CancellationToken ct = default) =>
            Task.FromResult(new List<StartupEntryInfo> { new() { Name = "OneDrive", IsEnabled = true, IsUserScope = true, CanToggleSafely = true } });

        public Task<FileOperationResult> SetUserStartupEntryEnabledAsync(string name, bool enable, CancellationToken ct = default) =>
            Task.FromResult(FileOperationResult.Ok());
    }
}
