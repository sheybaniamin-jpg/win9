using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Services;
using Windows9.Core.Services.Database;
using Windows9.Core.Utilities;
using Windows9.Services.FileManager;
using Xunit;

namespace FileManager.Tests;

public sealed class FileManagerServiceTests : IDisposable
{
    private readonly string _rootDir;
    private readonly string _recycleBinDir;
    private readonly FileManagerService _service;

    public FileManagerServiceTests()
    {
        _rootDir = Path.Combine(Path.GetTempPath(), $"win9-fm-tests-{Guid.NewGuid():N}");
        _recycleBinDir = Path.Combine(_rootDir, "_RecycleBin");
        Directory.CreateDirectory(_rootDir);
        Directory.CreateDirectory(_recycleBinDir);

        var db = new SqliteDatabaseService(Path.Combine(_rootDir, "test.db"));
        var settings = new SettingsService(db);
        _service = new FileManagerService(new LocalTestFileSystemPlatform(_recycleBinDir), settings);
    }

    public void Dispose()
    {
        try
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (Directory.Exists(_rootDir)) Directory.Delete(_rootDir, recursive: true);
        }
        catch { }
    }

    [Fact]
    public async Task RealFileLifecycle_CreateRenameCopyMoveSearchDelete_WorksOnDisk()
    {
        var workDir = Path.Combine(_rootDir, "Workspace");
        Directory.CreateDirectory(workDir);

        // Create folder & text file
        var dirRes = await _service.CreateFolderAsync(workDir, "Docs");
        Assert.True(dirRes.Success);
        Assert.True(Directory.Exists(dirRes.ResultingPath));

        var fileRes = await _service.CreateTextFileAsync(dirRes.ResultingPath!, "notes.txt", "Windows 9 Performance Edition");
        Assert.True(fileRes.Success);
        Assert.True(File.Exists(fileRes.ResultingPath));

        // Rename
        var renameRes = await _service.RenameAsync(fileRes.ResultingPath!, "release-notes.txt");
        Assert.True(renameRes.Success);
        Assert.True(File.Exists(renameRes.ResultingPath));
        Assert.False(File.Exists(fileRes.ResultingPath));

        // Copy & Paste into second folder
        var archiveDirRes = await _service.CreateFolderAsync(workDir, "Archive");
        _service.SetClipboardCopy([renameRes.ResultingPath!]);
        var pasteResults = await _service.PasteAsync(archiveDirRes.ResultingPath!);
        Assert.Single(pasteResults);
        Assert.True(pasteResults[0].Success);
        Assert.True(File.Exists(Path.Combine(archiveDirRes.ResultingPath!, "release-notes.txt")));

        // Search
        var searchHits = await _service.SearchAsync(workDir, "release-notes");
        Assert.Equal(2, searchHits.Count);

        // Properties
        var props = await _service.GetPropertiesAsync(workDir);
        Assert.NotNull(props);
        Assert.Equal(2, props!.FileCount);
        Assert.Equal(2, props.SubfolderCount);

        // Delete to Recycle Bin (verified moved, not lost)
        var delRes = await _service.DeleteToRecycleBinAsync(renameRes.ResultingPath!);
        Assert.True(delRes.Success);
        Assert.False(File.Exists(renameRes.ResultingPath));
        Assert.NotEmpty(Directory.GetFiles(_recycleBinDir));
    }

    [Fact]
    public async Task StorageAnalyzer_RanksLargestFilesFoldersAndCategories()
    {
        var scanRoot = Path.Combine(_rootDir, "ScanTarget");
        var mediaDir = Path.Combine(scanRoot, "Media");
        var docsDir = Path.Combine(scanRoot, "Documents");
        Directory.CreateDirectory(mediaDir);
        Directory.CreateDirectory(docsDir);

        var bigVideo = Path.Combine(mediaDir, "clip.mp4");
        await File.WriteAllBytesAsync(bigVideo, new byte[64 * 1024]);
        File.SetLastWriteTimeUtc(bigVideo, DateTime.UtcNow.AddDays(-240));

        var smallDoc = Path.Combine(docsDir, "spec.txt");
        await File.WriteAllBytesAsync(smallDoc, new byte[2048]);

        var analysis = await _service.AnalyzeStorageAsync(scanRoot, oldFileDaysThreshold: 180);

        Assert.Equal(2, analysis.TotalFiles);
        Assert.Equal(64 * 1024 + 2048, analysis.TotalScannedBytes);
        Assert.Equal("clip.mp4", analysis.LargestFiles[0].Name);
        Assert.Equal("Media", analysis.LargestFolders[0].Name);
        Assert.Single(analysis.OldFiles);
        Assert.Contains(analysis.TypeDistribution, c => c.CategoryName == "Videos");
    }

    private sealed class LocalTestFileSystemPlatform(string recycleBinDir) : IFileSystemPlatform
    {
        public Task<List<DriveVolumeInfo>> GetDriveVolumesAsync(CancellationToken ct = default) =>
            Task.FromResult(new List<DriveVolumeInfo> { new() { Name = "C:\\", RootPath = "C:\\", TotalBytes = 500_000_000_000, AvailableFreeBytes = 200_000_000_000, IsReady = true } });

        public Task<List<FileSystemItem>> ListDirectoryAsync(string path, CancellationToken ct = default)
        {
            var items = new List<FileSystemItem>();
            foreach (var d in Directory.EnumerateDirectories(path))
                items.Add(new FileSystemItem { Name = Path.GetFileName(d), FullPath = d, IsDirectory = true, TypeDescription = "Folder", LastModifiedUtc = Directory.GetLastWriteTimeUtc(d) });
            foreach (var f in Directory.EnumerateFiles(path))
            {
                var fi = new FileInfo(f);
                items.Add(new FileSystemItem { Name = fi.Name, FullPath = fi.FullName, IsDirectory = false, Extension = fi.Extension, TypeDescription = fi.Extension, SizeBytes = fi.Length, LastModifiedUtc = fi.LastWriteTimeUtc });
            }
            return Task.FromResult(items);
        }

        public Task<FilePropertiesInfo?> GetPropertiesAsync(string path, CancellationToken ct = default)
        {
            if (Directory.Exists(path))
            {
                var files = Directory.GetFiles(path, "*", SearchOption.AllDirectories);
                var dirs = Directory.GetDirectories(path, "*", SearchOption.AllDirectories);
                return Task.FromResult<FilePropertiesInfo?>(new FilePropertiesInfo
                {
                    Name = Path.GetFileName(path),
                    FullPath = path,
                    IsDirectory = true,
                    FileCount = files.Length,
                    SubfolderCount = dirs.Length,
                    SizeBytes = files.Sum(f => new FileInfo(f).Length)
                });
            }
            return Task.FromResult<FilePropertiesInfo?>(null);
        }

        public Task<FileOperationResult> CreateDirectoryAsync(string parentDirectory, string folderName, CancellationToken ct = default)
        {
            if (!PathValidator.IsValidFileOrFolderName(folderName)) return Task.FromResult(FileOperationResult.Fail("Invalid name"));
            var p = Path.Combine(parentDirectory, folderName);
            Directory.CreateDirectory(p);
            return Task.FromResult(FileOperationResult.Ok("Created", p));
        }

        public async Task<FileOperationResult> CreateTextFileAsync(string parentDirectory, string fileName, string initialContent = "", CancellationToken ct = default)
        {
            if (!PathValidator.IsValidFileOrFolderName(fileName)) return FileOperationResult.Fail("Invalid name");
            var p = Path.Combine(parentDirectory, fileName);
            await File.WriteAllTextAsync(p, initialContent, ct);
            return FileOperationResult.Ok("Created", p);
        }

        public Task<FileOperationResult> RenameAsync(string sourcePath, string newName, CancellationToken ct = default)
        {
            var dest = Path.Combine(Path.GetDirectoryName(sourcePath)!, newName);
            if (File.Exists(sourcePath)) File.Move(sourcePath, dest);
            else Directory.Move(sourcePath, dest);
            return Task.FromResult(FileOperationResult.Ok("Renamed", dest));
        }

        public Task<FileOperationResult> CopyAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken ct = default)
        {
            var dest = Path.Combine(destinationDirectory, Path.GetFileName(sourcePath));
            File.Copy(sourcePath, dest, overwrite);
            return Task.FromResult(FileOperationResult.Ok("Copied", dest));
        }

        public Task<FileOperationResult> MoveAsync(string sourcePath, string destinationDirectory, bool overwrite = false, CancellationToken ct = default)
        {
            var dest = Path.Combine(destinationDirectory, Path.GetFileName(sourcePath));
            File.Move(sourcePath, dest, overwrite);
            return Task.FromResult(FileOperationResult.Ok("Moved", dest));
        }

        public Task<FileOperationResult> DeleteToRecycleBinAsync(string path, CancellationToken ct = default)
        {
            var dest = Path.Combine(recycleBinDir, $"{Guid.NewGuid():N}_{Path.GetFileName(path)}");
            if (File.Exists(path)) File.Move(path, dest);
            else if (Directory.Exists(path)) Directory.Move(path, dest);
            return Task.FromResult(FileOperationResult.Ok("Recycled", dest));
        }

        public Task<FileOperationResult> OpenWithDefaultAppAsync(string path, CancellationToken ct = default) => Task.FromResult(FileOperationResult.Ok());
        public Task<FileOperationResult> OpenContainingFolderAsync(string path, CancellationToken ct = default) => Task.FromResult(FileOperationResult.Ok());
        public Task<FileOperationResult> LaunchSettingsUriAsync(string uri, CancellationToken ct = default) => Task.FromResult(FileOperationResult.Ok());
        public Task<List<ApplicationEntry>> DiscoverStartMenuApplicationsAsync(CancellationToken ct = default) => Task.FromResult(new List<ApplicationEntry>());
        public Task<FileOperationResult> LaunchExecutableAsync(string exe, string? args = null, string? wd = null, CancellationToken ct = default) => Task.FromResult(FileOperationResult.Ok());
    }
}
