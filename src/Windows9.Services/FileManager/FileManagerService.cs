using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Services.FileManager;

public sealed class FileManagerService : IFileManagerService
{
    private readonly IFileSystemPlatform _platform;
    private readonly ISettingsService _settings;

    public FileClipboardState Clipboard { get; } = new();

    public FileManagerService(IFileSystemPlatform platform, ISettingsService settings)
    {
        _platform = platform;
        _settings = settings;
    }

    public Task<List<DriveVolumeInfo>> GetDrivesAsync(CancellationToken cancellationToken = default) =>
        _platform.GetDriveVolumesAsync(cancellationToken);

    public async Task<List<FileSystemItem>> BrowseAsync(
        string path,
        FileSortField sortField = FileSortField.Name,
        bool ascending = true,
        string? filterText = null,
        CancellationToken cancellationToken = default)
    {
        var items = await _platform.ListDirectoryAsync(path, cancellationToken).ConfigureAwait(false);

        IEnumerable<FileSystemItem> query = items;
        if (!string.IsNullOrWhiteSpace(filterText))
        {
            var filter = filterText.Trim();
            query = query.Where(i => i.Name.Contains(filter, StringComparison.CurrentCultureIgnoreCase));
        }

        // Folders always grouped first, then sorted according to user selection
        IOrderedEnumerable<FileSystemItem> ordered = query.OrderByDescending(i => i.IsDirectory);
        ordered = (sortField, ascending) switch
        {
            (FileSortField.Name, true) => ordered.ThenBy(i => i.Name, StringComparer.CurrentCultureIgnoreCase),
            (FileSortField.Name, false) => ordered.ThenByDescending(i => i.Name, StringComparer.CurrentCultureIgnoreCase),
            (FileSortField.DateModified, true) => ordered.ThenBy(i => i.LastModifiedUtc),
            (FileSortField.DateModified, false) => ordered.ThenByDescending(i => i.LastModifiedUtc),
            (FileSortField.Type, true) => ordered.ThenBy(i => i.TypeDescription, StringComparer.CurrentCultureIgnoreCase).ThenBy(i => i.Name),
            (FileSortField.Type, false) => ordered.ThenByDescending(i => i.TypeDescription, StringComparer.CurrentCultureIgnoreCase).ThenBy(i => i.Name),
            (FileSortField.Size, true) => ordered.ThenBy(i => i.SizeBytes).ThenBy(i => i.Name),
            (FileSortField.Size, false) => ordered.ThenByDescending(i => i.SizeBytes).ThenBy(i => i.Name),
            _ => ordered.ThenBy(i => i.Name, StringComparer.CurrentCultureIgnoreCase)
        };

        return ordered.ToList();
    }

    public Task<List<FileSystemItem>> SearchAsync(string rootPath, string query, int maxResults = 250, CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var results = new List<FileSystemItem>();
            if (string.IsNullOrWhiteSpace(rootPath) || string.IsNullOrWhiteSpace(query) || !Directory.Exists(rootPath))
            {
                return results;
            }

            var term = query.Trim();
            var stack = new Stack<string>();
            stack.Push(rootPath);

            while (stack.Count > 0 && results.Count < maxResults)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var current = stack.Pop();

                try
                {
                    var dirInfo = new DirectoryInfo(current);
                    foreach (var sub in dirInfo.EnumerateDirectories())
                    {
                        cancellationToken.ThrowIfCancellationRequested();
                        if (sub.Name.Contains(term, StringComparison.CurrentCultureIgnoreCase))
                        {
                            results.Add(new FileSystemItem
                            {
                                Name = sub.Name,
                                FullPath = sub.FullName,
                                IsDirectory = true,
                                TypeDescription = "Folder",
                                CreatedUtc = sub.CreationTimeUtc,
                                LastModifiedUtc = sub.LastWriteTimeUtc,
                                Attributes = sub.Attributes
                            });
                            if (results.Count >= maxResults) break;
                        }

                        if (!sub.Attributes.HasFlag(FileAttributes.ReparsePoint))
                        {
                            stack.Push(sub.FullName);
                        }
                    }

                    foreach (var file in dirInfo.EnumerateFiles())
                    {
                        cancellationToken.ThrowIfCancellationRequested();
                        if (results.Count >= maxResults) break;
                        if (file.Name.Contains(term, StringComparison.CurrentCultureIgnoreCase))
                        {
                            results.Add(new FileSystemItem
                            {
                                Name = file.Name,
                                FullPath = file.FullName,
                                IsDirectory = false,
                                Extension = file.Extension,
                                TypeDescription = string.IsNullOrWhiteSpace(file.Extension) ? "File" : $"{file.Extension.TrimStart('.').ToUpperInvariant()} File",
                                SizeBytes = file.Length,
                                CreatedUtc = file.CreationTimeUtc,
                                LastModifiedUtc = file.LastWriteTimeUtc,
                                Attributes = file.Attributes
                            });
                        }
                    }
                }
                catch
                {
                    // Skip folders blocked by Windows ACL permissions
                }
            }

            return results;
        }, cancellationToken);
    }

    public Task<FilePropertiesInfo?> GetPropertiesAsync(string path, CancellationToken cancellationToken = default) =>
        _platform.GetPropertiesAsync(path, cancellationToken);

    public Task<FileOperationResult> CreateFolderAsync(string parentDirectory, string folderName, CancellationToken cancellationToken = default) =>
        _platform.CreateDirectoryAsync(parentDirectory, folderName, cancellationToken);

    public Task<FileOperationResult> CreateTextFileAsync(string parentDirectory, string fileName, string content = "", CancellationToken cancellationToken = default) =>
        _platform.CreateTextFileAsync(parentDirectory, fileName, content, cancellationToken);

    public Task<FileOperationResult> RenameAsync(string sourcePath, string newName, CancellationToken cancellationToken = default) =>
        _platform.RenameAsync(sourcePath, newName, cancellationToken);

    public void SetClipboardCopy(IEnumerable<string> paths)
    {
        Clipboard.Paths = paths.Where(p => !string.IsNullOrWhiteSpace(p)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        Clipboard.IsCut = false;
    }

    public void SetClipboardCut(IEnumerable<string> paths)
    {
        Clipboard.Paths = paths.Where(p => !string.IsNullOrWhiteSpace(p)).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        Clipboard.IsCut = true;
    }

    public async Task<List<FileOperationResult>> PasteAsync(string destinationDirectory, CancellationToken cancellationToken = default)
    {
        var results = new List<FileOperationResult>();
        if (!Clipboard.HasItems)
        {
            results.Add(FileOperationResult.Fail("Clipboard is empty."));
            return results;
        }

        foreach (var path in Clipboard.Paths.ToList())
        {
            var opResult = Clipboard.IsCut
                ? await _platform.MoveAsync(path, destinationDirectory, overwrite: false, cancellationToken).ConfigureAwait(false)
                : await _platform.CopyAsync(path, destinationDirectory, overwrite: false, cancellationToken).ConfigureAwait(false);
            results.Add(opResult);
        }

        if (Clipboard.IsCut && results.All(r => r.Success))
        {
            Clipboard.Paths.Clear();
            Clipboard.IsCut = false;
        }

        return results;
    }

    public Task<FileOperationResult> MoveAsync(string sourcePath, string destinationDirectory, CancellationToken cancellationToken = default) =>
        _platform.MoveAsync(sourcePath, destinationDirectory, overwrite: false, cancellationToken);

    public Task<FileOperationResult> DeleteToRecycleBinAsync(string path, CancellationToken cancellationToken = default) =>
        _platform.DeleteToRecycleBinAsync(path, cancellationToken);

    public async Task<FileOperationResult> OpenFileAsync(string path, CancellationToken cancellationToken = default)
    {
        var res = await _platform.OpenWithDefaultAppAsync(path, cancellationToken).ConfigureAwait(false);
        if (res.Success && File.Exists(path))
        {
            await _settings.RecordRecentFileAsync(path, cancellationToken).ConfigureAwait(false);
        }
        return res;
    }

    public Task<FileOperationResult> OpenContainingFolderAsync(string path, CancellationToken cancellationToken = default) =>
        _platform.OpenContainingFolderAsync(path, cancellationToken);

    public Task<StorageAnalysisResult> AnalyzeStorageAsync(
        string folderPath,
        int oldFileDaysThreshold = 180,
        IProgress<string>? progress = null,
        CancellationToken cancellationToken = default)
    {
        return Task.Run(() =>
        {
            var result = new StorageAnalysisResult { AnalyzedPath = folderPath };
            if (string.IsNullOrWhiteSpace(folderPath) || !Directory.Exists(folderPath))
            {
                return result;
            }

            var cutoffUtc = DateTimeOffset.UtcNow.AddDays(-Math.Max(1, oldFileDaysThreshold));
            var allFiles = new List<FileSystemItem>();
            var categoryBuckets = new Dictionary<string, (long Bytes, int Count)>(StringComparer.OrdinalIgnoreCase);
            var folderSizes = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);

            var stack = new Stack<DirectoryInfo>();
            stack.Push(new DirectoryInfo(folderPath));
            var scannedDirs = 0;

            while (stack.Count > 0)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var current = stack.Pop();
                scannedDirs++;
                if (scannedDirs % 25 == 0)
                {
                    progress?.Report(current.FullName);
                }

                try
                {
                    long dirDirectBytes = 0;
                    foreach (var file in current.EnumerateFiles())
                    {
                        cancellationToken.ThrowIfCancellationRequested();
                        try
                        {
                            var len = file.Length;
                            result.TotalFiles++;
                            result.TotalScannedBytes += len;
                            dirDirectBytes += len;

                            var category = ClassifyExtension(file.Extension);
                            categoryBuckets.TryGetValue(category, out var bucket);
                            categoryBuckets[category] = (bucket.Bytes + len, bucket.Count + 1);

                            allFiles.Add(new FileSystemItem
                            {
                                Name = file.Name,
                                FullPath = file.FullName,
                                IsDirectory = false,
                                Extension = file.Extension,
                                TypeDescription = category,
                                SizeBytes = len,
                                CreatedUtc = file.CreationTimeUtc,
                                LastModifiedUtc = file.LastWriteTimeUtc,
                                Attributes = file.Attributes
                            });
                        }
                        catch
                        {
                            // Skip transient or unreadable files
                        }
                    }

                    // Roll size up to direct immediate children of root folder for largest-folders ranking
                    var topChild = GetImmediateChildFolder(folderPath, current.FullName);
                    if (topChild is not null)
                    {
                        folderSizes.TryGetValue(topChild, out var acc);
                        folderSizes[topChild] = acc + dirDirectBytes;
                    }

                    foreach (var sub in current.EnumerateDirectories())
                    {
                        if (!sub.Attributes.HasFlag(FileAttributes.ReparsePoint))
                        {
                            result.TotalFolders++;
                            stack.Push(sub);
                        }
                    }
                }
                catch (UnauthorizedAccessException)
                {
                    result.AccessDeniedFolders++;
                }
                catch
                {
                    result.AccessDeniedFolders++;
                }
            }

            result.LargestFiles = allFiles
                .OrderByDescending(f => f.SizeBytes)
                .Take(40)
                .ToList();

            result.OldFiles = allFiles
                .Where(f => f.LastModifiedUtc < cutoffUtc)
                .OrderByDescending(f => f.SizeBytes)
                .Take(40)
                .ToList();

            result.LargestFolders = folderSizes
                .OrderByDescending(kv => kv.Value)
                .Take(25)
                .Select(kv => new FileSystemItem
                {
                    Name = Path.GetFileName(kv.Key),
                    FullPath = kv.Key,
                    IsDirectory = true,
                    TypeDescription = "Folder",
                    SizeBytes = kv.Value,
                    LastModifiedUtc = Directory.Exists(kv.Key) ? Directory.GetLastWriteTimeUtc(kv.Key) : DateTimeOffset.UtcNow
                })
                .ToList();

            var totalBytes = Math.Max(1L, result.TotalScannedBytes);
            result.TypeDistribution = categoryBuckets
                .OrderByDescending(kv => kv.Value.Bytes)
                .Select(kv => new StorageCategoryStat
                {
                    CategoryName = kv.Key,
                    TotalBytes = kv.Value.Bytes,
                    FileCount = kv.Value.Count,
                    Percentage = Math.Round((double)kv.Value.Bytes / totalBytes * 100.0, 1)
                })
                .ToList();

            result.CompletedAtUtc = DateTimeOffset.UtcNow;
            return result;
        }, cancellationToken);
    }

    private static string? GetImmediateChildFolder(string rootPath, string currentPath)
    {
        var fullRoot = Path.GetFullPath(rootPath).TrimEnd(Path.DirectorySeparatorChar);
        var fullCurrent = Path.GetFullPath(currentPath).TrimEnd(Path.DirectorySeparatorChar);
        if (string.Equals(fullRoot, fullCurrent, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        if (!fullCurrent.StartsWith(fullRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        var relative = fullCurrent[(fullRoot.Length + 1)..];
        var firstSep = relative.IndexOf(Path.DirectorySeparatorChar);
        var firstSegment = firstSep >= 0 ? relative[..firstSep] : relative;
        return Path.Combine(fullRoot, firstSegment);
    }

    private static string ClassifyExtension(string ext) => ext.ToLowerInvariant() switch
    {
        ".mp4" or ".mkv" or ".avi" or ".mov" or ".wmv" or ".webm" => "Videos",
        ".jpg" or ".jpeg" or ".png" or ".gif" or ".bmp" or ".webp" or ".svg" or ".psd" => "Images",
        ".mp3" or ".wav" or ".flac" or ".aac" or ".ogg" or ".m4a" => "Audio",
        ".pdf" or ".doc" or ".docx" or ".xls" or ".xlsx" or ".ppt" or ".pptx" or ".txt" or ".md" or ".csv" => "Documents",
        ".zip" or ".rar" or ".7z" or ".tar" or ".gz" or ".iso" => "Archives",
        ".exe" or ".msi" or ".dll" or ".sys" => "Executables & Libraries",
        ".cs" or ".json" or ".xml" or ".xaml" or ".js" or ".ts" or ".py" or ".cpp" or ".h" => "Code & Data",
        _ => "Other"
    };
}
