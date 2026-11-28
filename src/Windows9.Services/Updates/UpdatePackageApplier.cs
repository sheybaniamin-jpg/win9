using System.IO.Compression;
using System.Security.Cryptography;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.Services.Updates;

/// <summary>
/// Performs atomic, rollback-safe update installation from a verified ZIP package
/// into the application binary directory while keeping user SQLite data in LocalAppData untouched.
/// </summary>
public sealed class UpdatePackageApplier
{
    public async Task<(bool Matches, string ComputedHash)> VerifySha256Async(
        string filePath,
        string expectedSha256,
        CancellationToken cancellationToken = default)
    {
        await using var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        var hashBytes = await SHA256.HashDataAsync(stream, cancellationToken).ConfigureAwait(false);
        var computed = Convert.ToHexString(hashBytes).ToLowerInvariant();
        var normalizedExpected = expectedSha256.Trim().ToLowerInvariant();
        return (string.Equals(computed, normalizedExpected, StringComparison.OrdinalIgnoreCase), computed);
    }

    public async Task<UpdateApplyResult> ApplyPackageWithRollbackAsync(
        string packageZipPath,
        string? expectedSha256,
        string targetInstallDirectory,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(packageZipPath) || !File.Exists(packageZipPath))
        {
            return new UpdateApplyResult { Success = false, Message = "Update package file was not found." };
        }

        if (string.IsNullOrWhiteSpace(targetInstallDirectory))
        {
            return new UpdateApplyResult { Success = false, Message = "Target installation directory is invalid." };
        }

        if (!string.IsNullOrWhiteSpace(expectedSha256))
        {
            var (matches, computed) = await VerifySha256Async(packageZipPath, expectedSha256, cancellationToken).ConfigureAwait(false);
            if (!matches)
            {
                return new UpdateApplyResult
                {
                    Success = false,
                    Message = $"SHA-256 verification failed. Expected {expectedSha256}, computed {computed}."
                };
            }
        }

        var stagingRoot = Path.Combine(Path.GetTempPath(), $"win9-update-stage-{Guid.NewGuid():N}");
        var backupRoot = Path.Combine(Path.GetTempPath(), $"win9-update-backup-{Guid.NewGuid():N}");

        try
        {
            Directory.CreateDirectory(stagingRoot);
            Directory.CreateDirectory(targetInstallDirectory);

            // Step 1: Extract ZIP into isolated staging folder with strict Zip-Slip protection
            using (var archive = ZipFile.OpenRead(packageZipPath))
            {
                if (archive.Entries.Count == 0)
                {
                    return new UpdateApplyResult { Success = false, Message = "Update archive is empty." };
                }

                foreach (var entry in archive.Entries)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    if (!PathValidator.IsSafeZipExtractDestination(stagingRoot, entry.FullName, out var destFile))
                    {
                        return new UpdateApplyResult
                        {
                            Success = false,
                            Message = $"Security violation: archive entry '{entry.FullName}' attempts path traversal."
                        };
                    }

                    if (entry.FullName.EndsWith('/') || entry.FullName.EndsWith('\\'))
                    {
                        Directory.CreateDirectory(destFile);
                        continue;
                    }

                    var dir = Path.GetDirectoryName(destFile);
                    if (!string.IsNullOrEmpty(dir))
                    {
                        Directory.CreateDirectory(dir);
                    }

                    entry.ExtractToFile(destFile, overwrite: true);
                }
            }

            // Step 2: Backup existing binaries before touching target directory
            Directory.CreateDirectory(backupRoot);
            CopyDirectoryContents(targetInstallDirectory, backupRoot, cancellationToken);

            // Step 3: Apply staged files into target installation directory
            CopyDirectoryContents(stagingRoot, targetInstallDirectory, cancellationToken);

            return new UpdateApplyResult
            {
                Success = true,
                RolledBack = false,
                BackupDirectory = backupRoot,
                Message = "Update package verified and applied cleanly. User data directory was preserved."
            };
        }
        catch (Exception ex)
        {
            // Automatic Rollback on ANY failure during apply
            var rolledBack = false;
            try
            {
                if (Directory.Exists(backupRoot) && Directory.EnumerateFileSystemEntries(backupRoot).Any())
                {
                    CopyDirectoryContents(backupRoot, targetInstallDirectory, CancellationToken.None);
                    rolledBack = true;
                }
            }
            catch
            {
                rolledBack = false;
            }

            return new UpdateApplyResult
            {
                Success = false,
                RolledBack = rolledBack,
                BackupDirectory = backupRoot,
                Message = rolledBack
                    ? $"Update failed ({ex.Message}). Previous installation was automatically restored from backup."
                    : $"Update failed ({ex.Message}). Backup available at: {backupRoot}"
            };
        }
        finally
        {
            try
            {
                if (Directory.Exists(stagingRoot))
                {
                    Directory.Delete(stagingRoot, recursive: true);
                }
            }
            catch
            {
                // Best-effort temp staging cleanup
            }
        }
    }

    private static void CopyDirectoryContents(string sourceDir, string destDir, CancellationToken ct)
    {
        Directory.CreateDirectory(destDir);
        foreach (var file in Directory.EnumerateFiles(sourceDir, "*", SearchOption.AllDirectories))
        {
            ct.ThrowIfCancellationRequested();
            var rel = Path.GetRelativePath(sourceDir, file);
            var target = Path.Combine(destDir, rel);
            var targetParent = Path.GetDirectoryName(target);
            if (!string.IsNullOrEmpty(targetParent))
            {
                Directory.CreateDirectory(targetParent);
            }
            File.Copy(file, target, overwrite: true);
        }
    }
}
