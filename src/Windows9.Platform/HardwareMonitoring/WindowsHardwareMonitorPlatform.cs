using System.Diagnostics;
using System.Management;
using System.Runtime.InteropServices;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Platform.WindowsApi;

namespace Windows9.Platform.HardwareMonitoring;

/// <summary>
/// Real hardware telemetry backed strictly by Win32, PDH Performance Counters, and WMI.
/// Never invents values: metrics that the host hardware or Windows drivers do not expose
/// are returned as null / unavailable.
/// </summary>
public sealed class WindowsHardwareMonitorPlatform : IHardwareMonitorPlatform, IDisposable
{
    private readonly IFileSystemPlatform _fileSystem;
    private readonly object _counterLock = new();

    private bool _hasPrevSystemTimes;
    private ulong _prevIdle;
    private ulong _prevKernel;
    private ulong _prevUser;

    private string? _cachedCpuModel;
    private int _cachedPhysicalCores;
    private double? _cachedMaxClockMHz;

    private List<PerformanceCounter>? _perCoreCounters;
    private PerformanceCounter? _diskActiveCounter;
    private PerformanceCounter? _diskReadCounter;
    private PerformanceCounter? _diskWriteCounter;
    private bool _countersInitialized;
    private bool _disposed;

    public WindowsHardwareMonitorPlatform(IFileSystemPlatform fileSystem)
    {
        _fileSystem = fileSystem;
    }

    public Task<CpuMetrics> GetCpuMetricsAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            EnsureStaticCpuMetadata();
            EnsureCountersInitialized();

            var totalCpu = SampleSystemCpuPercent();
            var perCore = SamplePerCoreCpu();
            var currentClock = TryQueryCurrentCpuClockMHz();

            return new CpuMetrics
            {
                ModelName = _cachedCpuModel ?? "Unavailable",
                LogicalCoreCount = Environment.ProcessorCount,
                PhysicalCoreCount = _cachedPhysicalCores > 0 ? _cachedPhysicalCores : Environment.ProcessorCount,
                TotalUtilizationPercent = Math.Round(totalCpu, 1),
                PerCoreUtilizationPercent = perCore,
                CurrentFrequencyMHz = currentClock,
                MaxFrequencyMHz = _cachedMaxClockMHz,
                IsAvailable = true
            };
        }, cancellationToken);
    }

    public Task<RamMetrics> GetRamMetricsAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var memStatus = new NativeMethods.MEMORYSTATUSEX
            {
                dwLength = (uint)Marshal.SizeOf<NativeMethods.MEMORYSTATUSEX>()
            };

            if (NativeMethods.GlobalMemoryStatusEx(ref memStatus))
            {
                return new RamMetrics
                {
                    TotalPhysicalBytes = (long)memStatus.ullTotalPhys,
                    AvailablePhysicalBytes = (long)memStatus.ullAvailPhys,
                    IsAvailable = true
                };
            }

            return new RamMetrics { IsAvailable = false };
        }, cancellationToken);
    }

    public async Task<DiskActivityMetrics> GetDiskMetricsAsync(CancellationToken cancellationToken = default)
    {
        var volumes = await _fileSystem.GetDriveVolumesAsync(cancellationToken).ConfigureAwait(false);
        return await Task.Run(() =>
        {
            EnsureCountersInitialized();
            double? active = null;
            double? readBps = null;
            double? writeBps = null;
            var supported = false;

            lock (_counterLock)
            {
                try
                {
                    if (_diskActiveCounter is not null)
                    {
                        active = Math.Clamp(Math.Round(_diskActiveCounter.NextValue(), 1), 0, 100);
                        supported = true;
                    }
                    if (_diskReadCounter is not null)
                    {
                        readBps = Math.Max(0, _diskReadCounter.NextValue());
                        supported = true;
                    }
                    if (_diskWriteCounter is not null)
                    {
                        writeBps = Math.Max(0, _diskWriteCounter.NextValue());
                        supported = true;
                    }
                }
                catch
                {
                    supported = false;
                }
            }

            return new DiskActivityMetrics
            {
                Volumes = volumes,
                ActiveTimePercent = active,
                ReadBytesPerSecond = readBps,
                WriteBytesPerSecond = writeBps,
                IsActivitySupported = supported
            };
        }, cancellationToken).ConfigureAwait(false);
    }

    public Task<GpuMetrics> GetGpuMetricsAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var gpu = new GpuMetrics
            {
                IsAvailable = false,
                TemperatureCelsius = null, // Windows user-mode WMI/PDH does not reliably provide GPU temp without vendor SDK/kernel driver
                StatusNote = "GPU temperature requires vendor hardware driver telemetry and is omitted when unavailable."
            };

            try
            {
                using var searcher = new ManagementObjectSearcher(
                    "SELECT Name, DriverVersion, AdapterRAM FROM Win32_VideoController");
                foreach (ManagementObject obj in searcher.Get())
                {
                    using (obj)
                    {
                        var name = Convert.ToString(obj["Name"]);
                        if (string.IsNullOrWhiteSpace(name)) continue;

                        gpu.AdapterName = name.Trim();
                        gpu.DriverVersion = Convert.ToString(obj["DriverVersion"])?.Trim() ?? "Unavailable";

                        if (obj["AdapterRAM"] is not null && ulong.TryParse(Convert.ToString(obj["AdapterRAM"]), out var adapterRam) && adapterRam > 0)
                        {
                            gpu.DedicatedMemoryBytes = (long)adapterRam;
                        }
                        gpu.IsAvailable = true;
                        break;
                    }
                }
            }
            catch
            {
                gpu.StatusNote = "WMI GPU query unavailable on this system.";
            }

            // Try Windows 10/11 PDH GPU Engine utilization (real metric only if category exists)
            try
            {
                if (PerformanceCounterCategory.Exists("GPU Engine"))
                {
                    var category = new PerformanceCounterCategory("GPU Engine");
                    var instances = category.GetInstanceNames()
                        .Where(i => i.EndsWith("engtype_3D", StringComparison.OrdinalIgnoreCase))
                        .Take(16)
                        .ToList();

                    if (instances.Count > 0)
                    {
                        var counters = new List<PerformanceCounter>();
                        try
                        {
                            foreach (var inst in instances)
                            {
                                counters.Add(new PerformanceCounter("GPU Engine", "Utilization Percentage", inst, readOnly: true));
                            }
                            foreach (var c in counters) _ = c.NextValue();
                            Thread.Sleep(60);
                            double sum = 0;
                            foreach (var c in counters) sum += c.NextValue();
                            gpu.UtilizationPercent = Math.Clamp(Math.Round(sum, 1), 0, 100);
                        }
                        finally
                        {
                            foreach (var c in counters) c.Dispose();
                        }
                    }
                }
            }
            catch
            {
                gpu.UtilizationPercent = null;
            }

            // Try Windows 10/11 GPU Adapter Memory PDH counters for accurate >4GB VRAM + shared memory
            try
            {
                if (PerformanceCounterCategory.Exists("GPU Adapter Memory"))
                {
                    var memCat = new PerformanceCounterCategory("GPU Adapter Memory");
                    var firstInst = memCat.GetInstanceNames().FirstOrDefault();
                    if (!string.IsNullOrEmpty(firstInst))
                    {
                        using var ded = new PerformanceCounter("GPU Adapter Memory", "Dedicated Usage", firstInst, readOnly: true);
                        using var shd = new PerformanceCounter("GPU Adapter Memory", "Shared Usage", firstInst, readOnly: true);
                        var dedVal = (long)ded.NextValue();
                        var shdVal = (long)shd.NextValue();
                        if (dedVal > 0 && gpu.DedicatedMemoryBytes is null) gpu.DedicatedMemoryBytes = dedVal;
                        if (shdVal >= 0) gpu.SharedMemoryBytes = shdVal;
                    }
                }
            }
            catch
            {
                // Leave shared memory unavailable rather than inventing it
            }

            return gpu;
        }, cancellationToken);
    }

    public async Task<SystemDeviceInfo> GetSystemDeviceInfoAsync(CancellationToken cancellationToken = default)
    {
        var ram = await GetRamMetricsAsync(cancellationToken).ConfigureAwait(false);
        var gpu = await GetGpuMetricsAsync(cancellationToken).ConfigureAwait(false);

        return await Task.Run(() =>
        {
            EnsureStaticCpuMetadata();
            var info = new SystemDeviceInfo
            {
                DeviceName = Environment.MachineName,
                UserName = Environment.UserName,
                HostOsVersion = Environment.OSVersion.VersionString,
                OsArchitecture = RuntimeInformation.OSArchitecture.ToString(),
                ProcessorName = _cachedCpuModel ?? "Unavailable",
                LogicalProcessors = Environment.ProcessorCount,
                TotalRamBytes = ram.TotalPhysicalBytes,
                GpuSummary = gpu.IsAvailable ? $"{gpu.AdapterName} (Driver {gpu.DriverVersion})" : "Unavailable",
                DotNetRuntime = RuntimeInformation.FrameworkDescription,
                SystemUptime = TimeSpan.FromMilliseconds(Environment.TickCount64)
            };

            TryPopulateWmiField("SELECT Caption, Version, BuildNumber FROM Win32_OperatingSystem", obj =>
            {
                var caption = Convert.ToString(obj["Caption"])?.Trim();
                var build = Convert.ToString(obj["BuildNumber"])?.Trim();
                if (!string.IsNullOrWhiteSpace(caption))
                {
                    info.HostOsCaption = string.IsNullOrWhiteSpace(build) ? caption : $"{caption} (Build {build})";
                }
            });

            TryPopulateWmiField("SELECT Manufacturer, Model FROM Win32_ComputerSystem", obj =>
            {
                info.SystemManufacturer = Convert.ToString(obj["Manufacturer"])?.Trim() ?? "Unavailable";
                info.SystemModel = Convert.ToString(obj["Model"])?.Trim() ?? "Unavailable";
            });

            TryPopulateWmiField("SELECT SMBIOSBIOSVersion FROM Win32_BIOS", obj =>
            {
                info.BiosVersion = Convert.ToString(obj["SMBIOSBIOSVersion"])?.Trim() ?? "Unavailable";
            });

            return info;
        }, cancellationToken).ConfigureAwait(false);
    }

    private double SampleSystemCpuPercent()
    {
        if (!NativeMethods.GetSystemTimes(out var idleFt, out var kernelFt, out var userFt))
        {
            return 0;
        }

        var idle = idleFt.ToUInt64();
        var kernel = kernelFt.ToUInt64();
        var user = userFt.ToUInt64();

        if (!_hasPrevSystemTimes)
        {
            _prevIdle = idle;
            _prevKernel = kernel;
            _prevUser = user;
            _hasPrevSystemTimes = true;
            Thread.Sleep(50);
            if (!NativeMethods.GetSystemTimes(out idleFt, out kernelFt, out userFt))
            {
                return 0;
            }
            idle = idleFt.ToUInt64();
            kernel = kernelFt.ToUInt64();
            user = userFt.ToUInt64();
        }

        var idleDelta = idle >= _prevIdle ? idle - _prevIdle : 0;
        var kernelDelta = kernel >= _prevKernel ? kernel - _prevKernel : 0;
        var userDelta = user >= _prevUser ? user - _prevUser : 0;

        _prevIdle = idle;
        _prevKernel = kernel;
        _prevUser = user;

        var total = kernelDelta + userDelta;
        if (total == 0) return 0;

        var busy = total > idleDelta ? total - idleDelta : 0;
        return Math.Clamp((double)busy / total * 100.0, 0, 100);
    }

    private double[] SamplePerCoreCpu()
    {
        lock (_counterLock)
        {
            if (_perCoreCounters is null || _perCoreCounters.Count == 0)
            {
                return [];
            }

            var values = new double[_perCoreCounters.Count];
            for (var i = 0; i < _perCoreCounters.Count; i++)
            {
                try
                {
                    values[i] = Math.Clamp(Math.Round(_perCoreCounters[i].NextValue(), 1), 0, 100);
                }
                catch
                {
                    values[i] = 0;
                }
            }
            return values;
        }
    }

    private void EnsureStaticCpuMetadata()
    {
        if (_cachedCpuModel is not null) return;

        TryPopulateWmiField("SELECT Name, NumberOfCores, MaxClockSpeed FROM Win32_Processor", obj =>
        {
            _cachedCpuModel = Convert.ToString(obj["Name"])?.Trim() ?? "Unavailable";
            if (int.TryParse(Convert.ToString(obj["NumberOfCores"]), out var cores) && cores > 0)
            {
                _cachedPhysicalCores = cores;
            }
            if (double.TryParse(Convert.ToString(obj["MaxClockSpeed"]), out var maxMhz) && maxMhz > 0)
            {
                _cachedMaxClockMHz = maxMhz;
            }
        });

        _cachedCpuModel ??= "Unavailable";
    }

    private static double? TryQueryCurrentCpuClockMHz()
    {
        double? clock = null;
        TryPopulateWmiField("SELECT CurrentClockSpeed FROM Win32_Processor", obj =>
        {
            if (double.TryParse(Convert.ToString(obj["CurrentClockSpeed"]), out var mhz) && mhz > 0)
            {
                clock = mhz;
            }
        });
        return clock;
    }

    private void EnsureCountersInitialized()
    {
        if (_countersInitialized) return;
        lock (_counterLock)
        {
            if (_countersInitialized) return;
            _countersInitialized = true;

            try
            {
                var coreCount = Math.Min(Environment.ProcessorCount, 64);
                _perCoreCounters = new List<PerformanceCounter>(coreCount);
                for (var i = 0; i < coreCount; i++)
                {
                    var counter = new PerformanceCounter("Processor", "% Processor Time", i.ToString(), readOnly: true);
                    _ = counter.NextValue();
                    _perCoreCounters.Add(counter);
                }
            }
            catch
            {
                _perCoreCounters = null;
            }

            try
            {
                _diskActiveCounter = new PerformanceCounter("PhysicalDisk", "% Disk Time", "_Total", readOnly: true);
                _diskReadCounter = new PerformanceCounter("PhysicalDisk", "Disk Read Bytes/sec", "_Total", readOnly: true);
                _diskWriteCounter = new PerformanceCounter("PhysicalDisk", "Disk Write Bytes/sec", "_Total", readOnly: true);
                _ = _diskActiveCounter.NextValue();
                _ = _diskReadCounter.NextValue();
                _ = _diskWriteCounter.NextValue();
            }
            catch
            {
                _diskActiveCounter?.Dispose();
                _diskReadCounter?.Dispose();
                _diskWriteCounter?.Dispose();
                _diskActiveCounter = null;
                _diskReadCounter = null;
                _diskWriteCounter = null;
            }
        }
    }

    private static void TryPopulateWmiField(string query, Action<ManagementObject> handler)
    {
        try
        {
            using var searcher = new ManagementObjectSearcher(query);
            foreach (ManagementObject obj in searcher.Get())
            {
                using (obj)
                {
                    handler(obj);
                    break;
                }
            }
        }
        catch
        {
            // WMI unavailable or restricted
        }
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        lock (_counterLock)
        {
            if (_perCoreCounters is not null)
            {
                foreach (var c in _perCoreCounters) c.Dispose();
                _perCoreCounters.Clear();
            }
            _diskActiveCounter?.Dispose();
            _diskReadCounter?.Dispose();
            _diskWriteCounter?.Dispose();
        }
    }
}
