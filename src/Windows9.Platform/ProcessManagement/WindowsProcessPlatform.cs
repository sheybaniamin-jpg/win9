using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text.Json;
using Microsoft.Win32;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Platform.ProcessManagement;

public sealed class WindowsProcessPlatform : IProcessPlatform
{
    private const string UserRunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string UserDisabledRunKeyPath = @"Software\Windows9Performance\DisabledStartupBackup";
    private const string MachineRunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";

    private static readonly HashSet<string> ProtectedProcessNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "Idle", "System", "Registry", "smss", "csrss", "wininit", "services", "lsass", "lsm",
        "winlogon", "fontdrvhost", "svchost", "dwm", "sihost", "Memory Compression",
        "Secure System", "ntoskrnl", "MsMpEng", "NisSrv", "SecurityHealthService", "explorer",
        "Windows9.App", "Windows9.Updater"
    };

    private readonly ConcurrentDictionary<int, (TimeSpan TotalCpu, DateTimeOffset SampledAt)> _cpuSamples = new();

    public bool IsProtectedSystemProcess(int pid, string processName)
    {
        if (pid <= 4 || pid == Environment.ProcessId)
        {
            return true;
        }

        return ProtectedProcessNames.Contains(processName);
    }

    public Task<List<ProcessItemInfo>> GetProcessesAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var now = DateTimeOffset.UtcNow;
            var processors = Math.Max(1, Environment.ProcessorCount);
            var activePids = new HashSet<int>();
            var list = new List<ProcessItemInfo>();

            foreach (var proc in Process.GetProcesses())
            {
                cancellationToken.ThrowIfCancellationRequested();
                using (proc)
                {
                    try
                    {
                        var pid = proc.Id;
                        activePids.Add(pid);
                        var name = proc.ProcessName;
                        var protectedProc = IsProtectedSystemProcess(pid, name);

                        double cpuPercent = 0;
                        try
                        {
                            var cpuTime = proc.TotalProcessorTime;
                            if (_cpuSamples.TryGetValue(pid, out var prev))
                            {
                                var elapsedMs = (now - prev.SampledAt).TotalMilliseconds;
                                if (elapsedMs > 50)
                                {
                                    var cpuDeltaMs = (cpuTime - prev.TotalCpu).TotalMilliseconds;
                                    cpuPercent = Math.Clamp(cpuDeltaMs / (elapsedMs * processors) * 100.0, 0, 100);
                                }
                            }
                            _cpuSamples[pid] = (cpuTime, now);
                        }
                        catch
                        {
                            // Access denied for elevated/protected processes — leave 0 instead of guessing
                        }

                        var windowTitle = string.Empty;
                        try { windowTitle = proc.MainWindowTitle; } catch { }

                        string? exePath = null;
                        try { exePath = proc.MainModule?.FileName; } catch { }

                        var status = "Running";
                        try
                        {
                            if (!proc.Responding && !string.IsNullOrEmpty(windowTitle))
                            {
                                status = "Not Responding";
                            }
                        }
                        catch { }

                        list.Add(new ProcessItemInfo
                        {
                            ProcessId = pid,
                            ProcessName = name,
                            WindowTitle = windowTitle,
                            CpuPercent = Math.Round(cpuPercent, 1),
                            WorkingSetBytes = proc.WorkingSet64,
                            Status = status,
                            IsProtectedSystemProcess = protectedProc,
                            ExecutablePath = exePath
                        });
                    }
                    catch
                    {
                        // Process exited during enumeration
                    }
                }
            }

            // Prune exited processes from delta cache to prevent memory growth
            foreach (var key in _cpuSamples.Keys)
            {
                if (!activePids.Contains(key))
                {
                    _cpuSamples.TryRemove(key, out _);
                }
            }

            return list;
        }, cancellationToken);
    }

    public Task<FileOperationResult> TerminateProcessAsync(int pid, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            try
            {
                using var proc = Process.GetProcessById(pid);
                if (IsProtectedSystemProcess(proc.Id, proc.ProcessName))
                {
                    return FileOperationResult.Fail($"Refused to terminate protected system process '{proc.ProcessName}' (PID {pid}).");
                }

                proc.Kill(entireProcessTree: false);
                return FileOperationResult.Ok($"Process '{proc.ProcessName}' (PID {pid}) terminated.");
            }
            catch (ArgumentException)
            {
                return FileOperationResult.Fail("Process has already exited.");
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail($"Could not terminate process: {ex.Message}");
            }
        }, cancellationToken);
    }

    public Task<List<StartupEntryInfo>> GetStartupEntriesAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var entries = new List<StartupEntryInfo>();

            // 1. User-level enabled entries (HKCU\...\Run) — safe to toggle with backup
            ReadRegistryRunKey(Registry.CurrentUser, UserRunKeyPath, "HKCU\\Run (Current User)", isUserScope: true, isEnabled: true, entries);

            // 2. User-level disabled entries safely backed up by Windows 9
            ReadRegistryRunKey(Registry.CurrentUser, UserDisabledRunKeyPath, "HKCU\\Run (Disabled Backup)", isUserScope: true, isEnabled: false, entries);

            // 3. System-wide entries (HKLM\...\Run) — read-only inspection (never silently modified)
            ReadRegistryRunKey(Registry.LocalMachine, MachineRunKeyPath, "HKLM\\Run (System — Read-only)", isUserScope: false, isEnabled: true, entries);

            // 4. User Startup folder shortcuts
            var startupDir = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
            if (!string.IsNullOrWhiteSpace(startupDir) && Directory.Exists(startupDir))
            {
                foreach (var file in Directory.EnumerateFiles(startupDir))
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    entries.Add(new StartupEntryInfo
                    {
                        Id = $"folder:{Path.GetFileName(file)}",
                        Name = Path.GetFileNameWithoutExtension(file),
                        Command = file,
                        Location = "Startup Folder (Current User)",
                        IsUserScope = true,
                        IsEnabled = true,
                        CanToggleSafely = false
                    });
                }
            }

            return entries.OrderBy(e => e.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
        }, cancellationToken);
    }

    public Task<FileOperationResult> SetUserStartupEntryEnabledAsync(string entryName, bool enable, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (string.IsNullOrWhiteSpace(entryName))
            {
                return FileOperationResult.Fail("Invalid startup entry name.");
            }

            try
            {
                SaveStartupRegistryBackup();

                using var activeKey = Registry.CurrentUser.CreateSubKey(UserRunKeyPath, writable: true);
                using var disabledKey = Registry.CurrentUser.CreateSubKey(UserDisabledRunKeyPath, writable: true);

                if (activeKey is null || disabledKey is null)
                {
                    return FileOperationResult.Fail("Could not access user-level Registry startup key.");
                }

                if (!enable)
                {
                    var val = activeKey.GetValue(entryName) as string;
                    if (string.IsNullOrEmpty(val))
                    {
                        return FileOperationResult.Fail("User startup entry not found in active Run key.");
                    }

                    disabledKey.SetValue(entryName, val, RegistryValueKind.String);
                    activeKey.DeleteValue(entryName, throwOnMissingValue: false);
                    return FileOperationResult.Ok($"Disabled user startup entry '{entryName}' (backup saved).");
                }
                else
                {
                    var val = disabledKey.GetValue(entryName) as string;
                    if (string.IsNullOrEmpty(val))
                    {
                        return FileOperationResult.Fail("Backup entry not found to re-enable.");
                    }

                    activeKey.SetValue(entryName, val, RegistryValueKind.String);
                    disabledKey.DeleteValue(entryName, throwOnMissingValue: false);
                    return FileOperationResult.Ok($"Re-enabled user startup entry '{entryName}'.");
                }
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail($"Startup update failed: {ex.Message}");
            }
        }, cancellationToken);
    }

    private static void ReadRegistryRunKey(RegistryKey root, string subKeyPath, string locationLabel, bool isUserScope, bool isEnabled, List<StartupEntryInfo> output)
    {
        try
        {
            using var key = root.OpenSubKey(subKeyPath, writable: false);
            if (key is null) return;

            foreach (var name in key.GetValueNames())
            {
                var command = Convert.ToString(key.GetValue(name)) ?? string.Empty;
                output.Add(new StartupEntryInfo
                {
                    Id = $"{(isUserScope ? "hkcu" : "hklm")}:{name}",
                    Name = name,
                    Command = command,
                    Location = locationLabel,
                    IsUserScope = isUserScope,
                    IsEnabled = isEnabled,
                    CanToggleSafely = isUserScope
                });
            }
        }
        catch
        {
            // Respect restricted registry keys without crashing
        }
    }

    private static void SaveStartupRegistryBackup()
    {
        try
        {
            Directory.CreateDirectory(ProductInfo.BackupsDirectory);
            var snapshot = new Dictionary<string, string>();
            using var key = Registry.CurrentUser.OpenSubKey(UserRunKeyPath, writable: false);
            if (key is not null)
            {
                foreach (var name in key.GetValueNames())
                {
                    snapshot[name] = Convert.ToString(key.GetValue(name)) ?? string.Empty;
                }
            }

            var backupPath = Path.Combine(ProductInfo.BackupsDirectory, "hkcu-startup-backup.json");
            File.WriteAllText(backupPath, JsonSerializer.Serialize(snapshot, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch
        {
            // Non-fatal backup file write
        }
    }
}
