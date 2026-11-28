using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;
using Windows9.Platform.WindowsApi;

namespace Windows9.Platform.FileSystem;

public sealed class WindowsFileSystemPlatform : IFileSystemPlatform
{
    public Task<List<DriveVolumeInfo>> GetDriveVolumesAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var result = new List<DriveVolumeInfo>();
            foreach (var drive in DriveInfo.GetDrives())
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    var info = new DriveVolumeInfo
                    {
                        Name = drive.Name,
                        RootPath = drive.RootDirectory.FullName,
                        DriveTypeName = drive.DriveType.ToString(),
                        IsReady = drive.IsReady
                    };

                    if (drive.IsReady)
                    {
                        info.VolumeLabel = drive.VolumeLabel;
                        info.DriveFormat = drive.DriveFormat;
                        info.TotalBytes = drive.TotalSize;
                        info.AvailableFreeBytes = drive.AvailableFreeSpace;
                    }

                    result.Add(info);
                }
                catch
                {
                    // Skip temporarily inaccessible removable media without failing enumeration
                }
            }

            return result;
        }, cancellationToken);
    }

    public Task<List<FileSystemItem>> ListDirectoryAsync(string path, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var items = new List<FileSystemItem>();
            if (string.IsNullOrWhiteSpace(path) || !Directory.Exists(path))
            {
                return items;
            }

            var dirInfo = new DirectoryInfo(path);

            foreach (var sub in dirInfo.EnumerateDirectories())
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    items.Add(new FileSystemItem
                    {
                        Name = sub.Name,
                        FullPath = sub.FullName,
                        IsDirectory = true,
                        Extension = string.Empty,
                        TypeDescription = "Folder",
                        SizeBytes = 0,
                        CreatedUtc = sub.CreationTimeUtc,
                        LastModifiedUtc = sub.LastWriteTimeUtc,
                        Attributes = sub.Attributes
                    });
                }
                catch (UnauthorizedAccessException)
                {
                }
            }

            foreach (var file in dirInfo.EnumerateFiles())
            {
                cancellationToken.ThrowIfCancellationRequested();
                try
                {
                    var ext = file.Extension;
                    items.Add(new FileSystemItem
                    {
                        Name = file.Name,
                        FullPath = file.FullName,
                        IsDirectory = false,
                        Extension = ext,
                        TypeDescription = string.IsNullOrWhiteSpace(ext) ? "File" : $"{ext.TrimStart('.').ToUpperInvariant()} File",
                        SizeBytes = file.Length,
                        CreatedUtc = file.CreationTimeUtc,
                        LastModifiedUtc = file.LastWriteTimeUtc,
                        Attributes = file.Attributes
                    });
                }
                catch (UnauthorizedAccessException)
                {
                }
                catch (FileNotFoundException)
                {
                }
            }

            return items;
        }, cancellationToken);
    }

    public Task<FilePropertiesInfo?> GetPropertiesAsync(string path, CancellationToken cancellationToken = default)
    {
        return Task.Run<FilePropertiesInfo?>(() =>
        {
            if (string.IsNullOrWhiteSpace(path)) return null;

            if (File.Exists(path))
            {
                var fi = new FileInfo(path);
                return new FilePropertiesInfo
                {
                    Name = fi.Name,
                    FullPath = fi.FullName,
                    ParentDirectory = fi.DirectoryName ?? string.Empty,
                    IsDirectory = false,
                    TypeDescription = string.IsNullOrWhiteSpace(fi.Extension) ? "File" : $"{fi.Extension.TrimStart('.').ToUpperInvariant()} File",
                    SizeBytes = fi.Length,
                    FileCount = 1,
                    SubfolderCount = 0,
                    CreatedUtc = fi.CreationTimeUtc,
                    LastModifiedUtc = fi.LastWriteTimeUtc,
                    LastAccessedUtc = fi.LastAccessTimeUtc,
                    IsReadOnly = fi.IsReadOnly,
                    IsHidden = fi.Attributes.HasFlag(FileAttributes.Hidden)
                };
            }

            if (Directory.Exists(path))
            {
                var di = new DirectoryInfo(path);
                long totalSize = 0;
                var fileCount = 0;
                var folderCount = 0;

                var stack = new Stack<DirectoryInfo>();
                stack.Push(di);
                while (stack.Count > 0)
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    var current = stack.Pop();
                    try
                    {
                        foreach (var f in current.EnumerateFiles())
                        {
                            totalSize += f.Length;
                            fileCount++;
                        }

                        foreach (var sub in current.EnumerateDirectories())
                        {
                            if (!sub.Attributes.HasFlag(FileAttributes.ReparsePoint))
                            {
                                folderCount++;
                                stack.Push(sub);
                            }
                        }
                    }
                    catch
                    {
                        // Respect Windows folder ACL restrictions gracefully
                    }
                }

                return new FilePropertiesInfo
                {
                    Name = di.Name,
                    FullPath = di.FullName,
                    ParentDirectory = di.Parent?.FullName ?? string.Empty,
                    IsDirectory = true,
                    TypeDescription = "File Folder",
                    SizeBytes = totalSize,
                    FileCount = fileCount,
                    SubfolderCount = folderCount,
                    CreatedUtc = di.CreationTimeUtc,
                    LastModifiedUtc = di.LastWriteTimeUtc,
                    LastAccessedUtc = di.LastAccessTimeUtc,
                    IsReadOnly = di.Attributes.HasFlag(FileAttributes.ReadOnly),
                    IsHidden = di.Attributes.HasFlag(FileAttributes.Hidden)
                };
            }

            return null;
        }, cancellationToken);
    }

    public Task<FileOperationResult> CreateDirectoryAsync(string parentDirectory, string folderName, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsValidFileOrFolderName(folderName))
            {
                return FileOperationResult.Fail("Invalid folder name.");
            }

            if (string.IsNullOrWhiteSpace(parentDirectory) || !Directory.Exists(parentDirectory))
            {
                return FileOperationResult.Fail("Parent folder does not exist.");
            }

            try
            {
                var target = Path.Combine(parentDirectory, folderName.Trim());
                if (Directory.Exists(target) || File.Exists(target))
                {
                    return FileOperationResult.Fail("An item with this name already exists.");
                }

                Directory.CreateDirectory(target);
                return FileOperationResult.Ok("Folder created.", target);
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public async Task<FileOperationResult> CreateTextFileAsync(string parentDirectory, string fileName, string initialContent = "", CancellationToken cancellationToken = default)
    {
        if (!PathValidator.IsValidFileOrFolderName(fileName))
        {
            return FileOperationResult.Fail("Invalid file name.");
        }

        if (string.IsNullOrWhiteSpace(parentDirectory) || !Directory.Exists(parentDirectory))
        {
            return FileOperationResult.Fail("Parent folder does not exist.");
        }

        try
        {
            var target = Path.Combine(parentDirectory, fileName.Trim());
            if (File.Exists(target) || Directory.Exists(target))
            {
                return FileOperationResult.Fail("A file with this name already exists.");
            }

            await File.WriteAllTextAsync(target, initialContent, Encoding.UTF8, cancellationToken).ConfigureAwait(false);
            return FileOperationResult.Ok("File created.", target);
        }
        catch (Exception ex)
        {
            return FileOperationResult.Fail(ex.Message);
        }
    }

    public Task<FileOperationResult> RenameAsync(string sourcePath, string newName, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsValidFileOrFolderName(newName))
            {
                return FileOperationResult.Fail("Invalid new name.");
            }

            try
            {
                var parent = Path.GetDirectoryName(sourcePath);
                if (string.IsNullOrEmpty(parent))
                {
                    return FileOperationResult.Fail("Cannot rename root volume.");
                }

                var target = Path.Combine(parent, newName.Trim());
                if (string.Equals(sourcePath, target, StringComparison.OrdinalIgnoreCase))
                {
                    return FileOperationResult.Ok("No changes needed.", target);
                }

                if (File.Exists(sourcePath))
                {
                    File.Move(sourcePath, target, overwrite: false);
                    return FileOperationResult.Ok("File renamed.", target);
                }

                if (Directory.Exists(sourcePath))
                {
                    Directory.Move(sourcePath, target);
                    return FileOperationResult.Ok("Folder renamed.", target);
                }

                return FileOperationResult.Fail("Source item not found.");
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> CopyAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            try
            {
                if (!Directory.Exists(destinationDirectory))
                {
                    return FileOperationResult.Fail("Destination directory does not exist.");
                }

                if (File.Exists(sourcePath))
                {
                    var name = Path.GetFileName(sourcePath);
                    var destPath = ResolveNonConflictingPath(destinationDirectory, name, isDirectory: false, overwrite);
                    File.Copy(sourcePath, destPath, overwrite);
                    return FileOperationResult.Ok("File copied.", destPath);
                }

                if (Directory.Exists(sourcePath))
                {
                    var folderName = new DirectoryInfo(sourcePath).Name;
                    var destFolder = ResolveNonConflictingPath(destinationDirectory, folderName, isDirectory: true, overwrite);
                    var fullSource = Path.GetFullPath(sourcePath).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
                    var fullDest = Path.GetFullPath(destFolder).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
                    if (fullDest.StartsWith(fullSource, StringComparison.OrdinalIgnoreCase))
                    {
                        return FileOperationResult.Fail("Cannot copy a folder into itself.");
                    }

                    CopyDirectoryRecursive(sourcePath, destFolder, overwrite, cancellationToken);
                    return FileOperationResult.Ok("Folder copied.", destFolder);
                }

                return FileOperationResult.Fail("Source path does not exist.");
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> MoveAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            try
            {
                if (!Directory.Exists(destinationDirectory))
                {
                    return FileOperationResult.Fail("Destination directory does not exist.");
                }

                if (File.Exists(sourcePath))
                {
                    var destPath = Path.Combine(destinationDirectory, Path.GetFileName(sourcePath));
                    if (string.Equals(Path.GetFullPath(sourcePath), Path.GetFullPath(destPath), StringComparison.OrdinalIgnoreCase))
                    {
                        return FileOperationResult.Ok("Item already in target folder.", destPath);
                    }
                    File.Move(sourcePath, destPath, overwrite);
                    return FileOperationResult.Ok("File moved.", destPath);
                }

                if (Directory.Exists(sourcePath))
                {
                    var folderName = new DirectoryInfo(sourcePath).Name;
                    var destFolder = Path.Combine(destinationDirectory, folderName);
                    var fullSource = Path.GetFullPath(sourcePath).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
                    var fullDest = Path.GetFullPath(destFolder).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
                    if (fullDest.StartsWith(fullSource, StringComparison.OrdinalIgnoreCase))
                    {
                        return FileOperationResult.Fail("Cannot move a folder into itself.");
                    }

                    if (string.Equals(Path.GetPathRoot(sourcePath), Path.GetPathRoot(destFolder), StringComparison.OrdinalIgnoreCase))
                    {
                        Directory.Move(sourcePath, destFolder);
                    }
                    else
                    {
                        CopyDirectoryRecursive(sourcePath, destFolder, overwrite, cancellationToken);
                        Directory.Delete(sourcePath, recursive: true);
                    }
                    return FileOperationResult.Ok("Folder moved.", destFolder);
                }

                return FileOperationResult.Fail("Source path does not exist.");
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> DeleteToRecycleBinAsync(string path, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (string.IsNullOrWhiteSpace(path) || (!File.Exists(path) && !Directory.Exists(path)))
            {
                return FileOperationResult.Fail("Target item does not exist.");
            }

            try
            {
                var fullPath = Path.GetFullPath(path);
                var op = new NativeMethods.SHFILEOPSTRUCT
                {
                    wFunc = NativeMethods.FO_DELETE,
                    pFrom = fullPath + "\0\0",
                    fFlags = (ushort)(NativeMethods.FOF_ALLOWUNDO | NativeMethods.FOF_NOCONFIRMATION | NativeMethods.FOF_NOERRORUI | NativeMethods.FOF_SILENT)
                };

                var code = NativeMethods.SHFileOperationW(ref op);
                if (code == 0 && !op.fAnyOperationsAborted)
                {
                    return FileOperationResult.Ok("Moved to Windows Recycle Bin.", fullPath);
                }

                return FileOperationResult.Fail($"Windows Recycle Bin operation failed (code {code}).");
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> OpenWithDefaultAppAsync(string path, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsSafeExistingPath(path))
            {
                return FileOperationResult.Fail("File or folder does not exist.");
            }

            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = Path.GetFullPath(path),
                    UseShellExecute = true
                });
                return FileOperationResult.Ok("Opened with Windows default handler.", path);
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> OpenContainingFolderAsync(string path, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsSafeExistingPath(path))
            {
                return FileOperationResult.Fail("Target does not exist.");
            }

            try
            {
                var full = Path.GetFullPath(path);
                Process.Start(new ProcessStartInfo
                {
                    FileName = "explorer.exe",
                    Arguments = $"/select,\"{full}\"",
                    UseShellExecute = false
                });
                return FileOperationResult.Ok("Opened containing folder.", full);
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<FileOperationResult> LaunchSettingsUriAsync(string msSettingsUri, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsValidWindowsSettingsUri(msSettingsUri))
            {
                return FileOperationResult.Fail("Invalid Windows Settings URI.");
            }

            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = msSettingsUri.Trim(),
                    UseShellExecute = true
                });
                return FileOperationResult.Ok("Opened host Windows Settings.", msSettingsUri);
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    public Task<List<ApplicationEntry>> DiscoverStartMenuApplicationsAsync(CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var discovered = new Dictionary<string, ApplicationEntry>(StringComparer.OrdinalIgnoreCase);
            var roots = new[]
            {
                Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms),
                Environment.GetFolderPath(Environment.SpecialFolder.Programs)
            }.Where(p => !string.IsNullOrWhiteSpace(p) && Directory.Exists(p)).Distinct(StringComparer.OrdinalIgnoreCase);

            foreach (var root in roots)
            {
                var options = new EnumerationOptions
                {
                    IgnoreInaccessible = true,
                    RecurseSubdirectories = true,
                    AttributesToSkip = FileAttributes.Hidden | FileAttributes.System
                };

                foreach (var lnkPath in Directory.EnumerateFiles(root, "*.lnk", options))
                {
                    cancellationToken.ThrowIfCancellationRequested();
                    var displayName = Path.GetFileNameWithoutExtension(lnkPath);
                    if (string.IsNullOrWhiteSpace(displayName) ||
                        displayName.Contains("uninstall", StringComparison.OrdinalIgnoreCase) ||
                        displayName.Contains("readme", StringComparison.OrdinalIgnoreCase) ||
                        displayName.Contains("help", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    var resolved = ShortcutResolver.TryResolve(lnkPath);
                    if (resolved is null || !resolved.TargetPath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) || !File.Exists(resolved.TargetPath))
                    {
                        continue;
                    }

                    var key = $"{displayName}|{resolved.TargetPath}";
                    if (discovered.ContainsKey(key))
                    {
                        continue;
                    }

                    var parentFolder = Path.GetFileName(Path.GetDirectoryName(lnkPath) ?? string.Empty);
                    var idHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key.ToLowerInvariant())))[..16];

                    discovered[key] = new ApplicationEntry
                    {
                        Id = $"winapp-{idHash}",
                        DisplayName = displayName,
                        ExecutablePath = resolved.TargetPath,
                        Arguments = resolved.Arguments,
                        WorkingDirectory = resolved.WorkingDirectory ?? Path.GetDirectoryName(resolved.TargetPath),
                        ShortcutFilePath = lnkPath,
                        Category = string.IsNullOrWhiteSpace(parentFolder) ? "Windows" : parentFolder,
                        IconGlyph = "\uE756",
                        IsBuiltIn = false,
                        TargetExists = true
                    };
                }
            }

            return discovered.Values
                .OrderBy(a => a.DisplayName, StringComparer.CurrentCultureIgnoreCase)
                .ToList();
        }, cancellationToken);
    }

    public Task<FileOperationResult> LaunchExecutableAsync(string executablePath, string? arguments = null, string? workingDirectory = null, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            if (!PathValidator.IsValidatedExecutablePath(executablePath))
            {
                return FileOperationResult.Fail("Executable target is missing or failed security validation.");
            }

            try
            {
                var fullExe = Path.GetFullPath(executablePath.Trim('"'));
                var startInfo = new ProcessStartInfo
                {
                    FileName = fullExe,
                    WorkingDirectory = !string.IsNullOrWhiteSpace(workingDirectory) && Directory.Exists(workingDirectory)
                        ? workingDirectory
                        : Path.GetDirectoryName(fullExe) ?? Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                    UseShellExecute = fullExe.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase)
                };

                if (!string.IsNullOrWhiteSpace(arguments))
                {
                    startInfo.Arguments = arguments;
                }

                Process.Start(startInfo);
                return FileOperationResult.Ok("Application launched.", fullExe);
            }
            catch (Exception ex)
            {
                return FileOperationResult.Fail(ex.Message);
            }
        }, cancellationToken);
    }

    private static string ResolveNonConflictingPath(string destinationDirectory, string itemName, bool isDirectory, bool overwrite)
    {
        var candidate = Path.Combine(destinationDirectory, itemName);
        if (overwrite || (!File.Exists(candidate) && !Directory.Exists(candidate)))
        {
            return candidate;
        }

        var baseName = isDirectory ? itemName : Path.GetFileNameWithoutExtension(itemName);
        var ext = isDirectory ? string.Empty : Path.GetExtension(itemName);
        for (var i = 1; i <= 9999; i++)
        {
            var next = Path.Combine(destinationDirectory, $"{baseName} ({i}){ext}");
            if (!File.Exists(next) && !Directory.Exists(next))
            {
                return next;
            }
        }

        return Path.Combine(destinationDirectory, $"{baseName}_{Guid.NewGuid():N}{ext}");
    }

    private static void CopyDirectoryRecursive(string sourceDir, string destDir, bool overwrite, CancellationToken ct)
    {
        Directory.CreateDirectory(destDir);
        foreach (var file in Directory.EnumerateFiles(sourceDir))
        {
            ct.ThrowIfCancellationRequested();
            var targetFile = Path.Combine(destDir, Path.GetFileName(file));
            File.Copy(file, targetFile, overwrite);
        }

        foreach (var subDir in Directory.EnumerateDirectories(sourceDir))
        {
            ct.ThrowIfCancellationRequested();
            var targetSub = Path.Combine(destDir, Path.GetFileName(subDir));
            CopyDirectoryRecursive(subDir, targetSub, overwrite, ct);
        }
    }
}
