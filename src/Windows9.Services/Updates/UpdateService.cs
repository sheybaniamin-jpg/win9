using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.Services.Updates;

public sealed class UpdateService : IUpdateService
{
    private static readonly Regex Sha256Regex = new("^[a-fA-F0-9]{64}$", RegexOptions.Compiled);
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly ISettingsService _settings;
    private readonly HttpClient _httpClient;
    private readonly UpdatePackageApplier _applier = new();

    public UpdateService(ISettingsService settings, HttpClient? httpClient = null)
    {
        _settings = settings;
        _httpClient = httpClient ?? new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
    }

    public async Task<UpdateCheckResult> CheckForUpdatesAsync(CancellationToken cancellationToken = default)
    {
        var currentVersion = ProductInfo.VersionString;
        var currentBuild = ProductInfo.BuildNumber;
        var feedUrl = _settings.Current.UpdateFeedUrl?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(feedUrl))
        {
            return new UpdateCheckResult
            {
                Status = UpdateCheckStatus.NotConfigured,
                CurrentVersion = currentVersion,
                CurrentBuild = currentBuild,
                Message = "Update server has not been connected yet. Configure a valid HTTPS update manifest URL or use offline local package installation."
            };
        }

        if (!PathValidator.IsValidHttpsUrl(feedUrl))
        {
            return new UpdateCheckResult
            {
                Status = UpdateCheckStatus.InvalidManifest,
                CurrentVersion = currentVersion,
                CurrentBuild = currentBuild,
                Message = "Update feed URL must use a valid HTTPS address."
            };
        }

        try
        {
            using var response = await _httpClient.GetAsync(feedUrl, cancellationToken).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
            {
                return new UpdateCheckResult
                {
                    Status = UpdateCheckStatus.NetworkError,
                    CurrentVersion = currentVersion,
                    CurrentBuild = currentBuild,
                    Message = $"Update server returned HTTP {(int)response.StatusCode} ({response.ReasonPhrase})."
                };
            }

            var json = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
            var (valid, manifest, error) = await ParseAndValidateManifestAsync(json).ConfigureAwait(false);
            if (!valid || manifest is null)
            {
                return new UpdateCheckResult
                {
                    Status = UpdateCheckStatus.InvalidManifest,
                    CurrentVersion = currentVersion,
                    CurrentBuild = currentBuild,
                    Message = error
                };
            }

            // Channel check: stable users should not be offered beta manifests
            if (_settings.Current.UpdateChannel == ReleaseChannel.Stable &&
                manifest.Channel.Equals("beta", StringComparison.OrdinalIgnoreCase))
            {
                return new UpdateCheckResult
                {
                    Status = UpdateCheckStatus.UpToDate,
                    CurrentVersion = currentVersion,
                    CurrentBuild = currentBuild,
                    Manifest = manifest,
                    Message = "No new Stable channel release is available (latest feed item is Beta)."
                };
            }

            if (!VersionComparer.IsNewerVersion(currentVersion, currentBuild, manifest.Version, manifest.Build))
            {
                return new UpdateCheckResult
                {
                    Status = UpdateCheckStatus.UpToDate,
                    CurrentVersion = currentVersion,
                    CurrentBuild = currentBuild,
                    Manifest = manifest,
                    Message = $"Windows 9 Performance Edition {currentVersion} (Build {currentBuild}) is up to date."
                };
            }

            if (!VersionComparer.MeetsMinimumVersion(currentVersion, manifest.MinimumSupportedVersion))
            {
                return new UpdateCheckResult
                {
                    Status = UpdateCheckStatus.MinimumVersionNotMet,
                    CurrentVersion = currentVersion,
                    CurrentBuild = currentBuild,
                    Manifest = manifest,
                    Message = $"Update {manifest.Version} requires at least version {manifest.MinimumSupportedVersion}."
                };
            }

            return new UpdateCheckResult
            {
                Status = UpdateCheckStatus.UpdateAvailable,
                CurrentVersion = currentVersion,
                CurrentBuild = currentBuild,
                Manifest = manifest,
                Message = $"Version {manifest.Version} (Build {manifest.Build}) is available."
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            return new UpdateCheckResult
            {
                Status = UpdateCheckStatus.NetworkError,
                CurrentVersion = currentVersion,
                CurrentBuild = currentBuild,
                Message = $"Could not reach update server: {ex.Message}"
            };
        }
    }

    public Task<(bool Valid, ReleaseManifest? Manifest, string Error)> ParseAndValidateManifestAsync(string jsonContent)
    {
        if (string.IsNullOrWhiteSpace(jsonContent))
        {
            return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, "Manifest JSON is empty."));
        }

        try
        {
            var manifest = JsonSerializer.Deserialize<ReleaseManifest>(jsonContent, JsonOptions);
            if (manifest is null)
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, "Failed to deserialize release manifest."));
            }

            if (!string.Equals(manifest.Product.Trim(), ProductInfo.ProductName, StringComparison.OrdinalIgnoreCase))
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, $"Manifest product '{manifest.Product}' does not match '{ProductInfo.ProductName}'."));
            }

            if (!VersionComparer.TryParse(manifest.Version, out _, manifest.Build) || manifest.Build <= 0)
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, "Manifest contains an invalid version or build number."));
            }

            if (!string.Equals(manifest.Architecture.Trim(), ProductInfo.Architecture, StringComparison.OrdinalIgnoreCase))
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, $"Manifest architecture '{manifest.Architecture}' does not match '{ProductInfo.Architecture}'."));
            }

            if (!PathValidator.IsValidHttpsUrl(manifest.DownloadUrl))
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, "Manifest downloadUrl must be a valid HTTPS URL."));
            }

            if (!Sha256Regex.IsMatch(manifest.Sha256.Trim()))
            {
                return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, "Manifest sha256 must be a valid 64-character hexadecimal SHA-256 digest."));
            }

            return Task.FromResult<(bool, ReleaseManifest?, string)>((true, manifest, string.Empty));
        }
        catch (JsonException ex)
        {
            return Task.FromResult<(bool, ReleaseManifest?, string)>((false, null, $"Malformed manifest JSON: {ex.Message}"));
        }
    }

    public async Task<(bool Success, string? LocalPackagePath, string Message)> DownloadAndVerifyUpdateAsync(
        ReleaseManifest manifest,
        IProgress<UpdateDownloadProgress>? progress = null,
        CancellationToken cancellationToken = default)
    {
        if (!PathValidator.IsValidHttpsUrl(manifest.DownloadUrl))
        {
            return (false, null, "Download URL must use HTTPS.");
        }

        Directory.CreateDirectory(ProductInfo.UpdatesDirectory);
        var packagePath = Path.Combine(ProductInfo.UpdatesDirectory, $"Windows9-{manifest.Version}-build{manifest.Build}-x64.zip");
        var tempPath = packagePath + ".downloading";

        try
        {
            using var response = await _httpClient.GetAsync(manifest.DownloadUrl, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
            if (!response.IsSuccessStatusCode)
            {
                return (false, null, $"Download failed with HTTP {(int)response.StatusCode}.");
            }

            var totalBytes = response.Content.Headers.ContentLength;
            await using (var remoteStream = await response.Content.ReadAsStreamAsync(cancellationToken).ConfigureAwait(false))
            await using (var localStream = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true))
            {
                var buffer = new byte[81920];
                long received = 0;
                int read;
                while ((read = await remoteStream.ReadAsync(buffer, cancellationToken).ConfigureAwait(false)) > 0)
                {
                    await localStream.WriteAsync(buffer.AsMemory(0, read), cancellationToken).ConfigureAwait(false);
                    received += read;
                    progress?.Report(new UpdateDownloadProgress
                    {
                        BytesReceived = received,
                        TotalBytes = totalBytes,
                        StatusMessage = $"Downloading {manifest.Version}..."
                    });
                }
            }

            progress?.Report(new UpdateDownloadProgress
            {
                BytesReceived = totalBytes ?? 0,
                TotalBytes = totalBytes,
                StatusMessage = "Verifying SHA-256 cryptographic checksum..."
            });

            var (verified, computed, msg) = await VerifyFileSha256Async(tempPath, manifest.Sha256, cancellationToken).ConfigureAwait(false);
            if (!verified)
            {
                File.Delete(tempPath);
                await RecordHistoryAsync(manifest.Version, manifest.Build, "Failed", $"SHA-256 mismatch ({computed})", cancellationToken).ConfigureAwait(false);
                return (false, null, msg);
            }

            File.Move(tempPath, packagePath, overwrite: true);
            return (true, packagePath, "Download complete and SHA-256 verified.");
        }
        catch (Exception ex)
        {
            if (File.Exists(tempPath))
            {
                try { File.Delete(tempPath); } catch { }
            }

            await RecordHistoryAsync(manifest.Version, manifest.Build, "Failed", ex.Message, cancellationToken).ConfigureAwait(false);
            return (false, null, $"Download error: {ex.Message}");
        }
    }

    public async Task<(bool Success, string ComputedSha256, string Message)> VerifyFileSha256Async(
        string filePath,
        string expectedSha256,
        CancellationToken cancellationToken = default)
    {
        if (!File.Exists(filePath))
        {
            return (false, string.Empty, "File does not exist.");
        }

        if (!Sha256Regex.IsMatch(expectedSha256.Trim()))
        {
            return (false, string.Empty, "Expected SHA-256 hash format is invalid.");
        }

        var (matches, computed) = await _applier.VerifySha256Async(filePath, expectedSha256, cancellationToken).ConfigureAwait(false);
        return matches
            ? (true, computed, "SHA-256 verification succeeded.")
            : (false, computed, $"SHA-256 mismatch. Expected {expectedSha256}, actual {computed}.");
    }

    public async Task<UpdateApplyResult> ApplyLocalUpdatePackageAsync(
        string packageZipPath,
        string? expectedSha256,
        string targetInstallDirectory,
        CancellationToken cancellationToken = default)
    {
        var result = await _applier.ApplyPackageWithRollbackAsync(packageZipPath, expectedSha256, targetInstallDirectory, cancellationToken).ConfigureAwait(false);
        await RecordHistoryAsync(
            ProductInfo.VersionString,
            ProductInfo.BuildNumber,
            result.Success ? "Succeeded" : (result.RolledBack ? "RolledBack" : "Failed"),
            result.Message,
            cancellationToken).ConfigureAwait(false);
        return result;
    }

    public async Task<FileOperationResult> LaunchUpdaterForPackageAsync(
        string verifiedPackagePath,
        string targetVersion,
        int targetBuild,
        CancellationToken cancellationToken = default)
    {
        if (!File.Exists(verifiedPackagePath))
        {
            return FileOperationResult.Fail("Verified update package file not found.");
        }

        var installDir = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
        var updaterExe = Path.Combine(installDir, "Windows9.Updater.exe");
        if (!File.Exists(updaterExe))
        {
            return FileOperationResult.Fail($"Updater executable not found at {updaterExe}.");
        }

        // Copy updater to temp directory so it can replace files in the live install directory safely
        var tempUpdaterDir = Path.Combine(ProductInfo.UpdatesDirectory, "UpdaterRunner");
        Directory.CreateDirectory(tempUpdaterDir);
        var tempUpdaterExe = Path.Combine(tempUpdaterDir, "Windows9.Updater.exe");
        foreach (var file in Directory.EnumerateFiles(installDir, "Windows9.Updater*"))
        {
            File.Copy(file, Path.Combine(tempUpdaterDir, Path.GetFileName(file)), overwrite: true);
        }

        var psi = new ProcessStartInfo
        {
            FileName = File.Exists(tempUpdaterExe) ? tempUpdaterExe : updaterExe,
            UseShellExecute = false,
            WorkingDirectory = tempUpdaterDir
        };
        psi.ArgumentList.Add("--package");
        psi.ArgumentList.Add(verifiedPackagePath);
        psi.ArgumentList.Add("--target");
        psi.ArgumentList.Add(installDir);
        psi.ArgumentList.Add("--wait-pid");
        psi.ArgumentList.Add(Environment.ProcessId.ToString());
        psi.ArgumentList.Add("--relaunch");
        psi.ArgumentList.Add(Path.Combine(installDir, "Windows9.App.exe"));

        await RecordHistoryAsync(targetVersion, targetBuild, "PendingInstall", $"Launched updater for {Path.GetFileName(verifiedPackagePath)}", cancellationToken).ConfigureAwait(false);

        Process.Start(psi);
        return FileOperationResult.Ok("Updater launched. Closing Windows 9 to apply update cleanly.");
    }

    private Task RecordHistoryAsync(string toVersion, int toBuild, string status, string notes, CancellationToken ct)
    {
        return _settings.AddUpdateHistoryAsync(new UpdateHistoryEntry
        {
            FromVersion = ProductInfo.VersionString,
            ToVersion = toVersion,
            ToBuild = toBuild,
            Channel = _settings.Current.UpdateChannel.ToString(),
            Status = status,
            Notes = notes,
            TimestampUtc = DateTimeOffset.UtcNow
        }, ct);
    }
}
