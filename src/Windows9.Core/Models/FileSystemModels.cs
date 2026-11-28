namespace Windows9.Core.Models;

public sealed class DriveVolumeInfo
{
    public string Name { get; set; } = string.Empty;
    public string RootPath { get; set; } = string.Empty;
    public string VolumeLabel { get; set; } = string.Empty;
    public string DriveFormat { get; set; } = string.Empty;
    public string DriveTypeName { get; set; } = string.Empty;
    public long TotalBytes { get; set; }
    public long AvailableFreeBytes { get; set; }
    public long UsedBytes => Math.Max(0, TotalBytes - AvailableFreeBytes);
    public double UsedPercent => TotalBytes > 0 ? Math.Round((double)UsedBytes / TotalBytes * 100.0, 1) : 0;
    public bool IsReady { get; set; }

    public string DisplayTitle => string.IsNullOrWhiteSpace(VolumeLabel)
        ? $"{DriveTypeName} ({Name.TrimEnd('\\')})"
        : $"{VolumeLabel} ({Name.TrimEnd('\\')})";
}

public sealed class FileSystemItem
{
    public string Name { get; set; } = string.Empty;
    public string FullPath { get; set; } = string.Empty;
    public bool IsDirectory { get; set; }
    public string Extension { get; set; } = string.Empty;
    public string TypeDescription { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string FormattedSize => IsDirectory ? "—" : Utilities.FormatHelper.FormatBytes(SizeBytes);
    public DateTimeOffset LastModifiedUtc { get; set; }
    public DateTimeOffset CreatedUtc { get; set; }
    public FileAttributes Attributes { get; set; }
    public string IconGlyph => IsDirectory ? "\uE8B7" : Extension.ToLowerInvariant() switch
    {
        ".txt" or ".md" or ".log" or ".json" or ".xml" or ".csv" => "\uE8A5",
        ".png" or ".jpg" or ".jpeg" or ".bmp" or ".gif" or ".webp" or ".ico" => "\uEB9F",
        ".exe" or ".msi" or ".lnk" => "\uE756",
        ".zip" or ".7z" or ".rar" => "\uF012",
        ".mp3" or ".wav" or ".flac" => "\uE8D6",
        ".mp4" or ".mkv" or ".avi" => "\uE714",
        ".pdf" => "\uEA90",
        _ => "\uE7C3"
    };
}

public sealed class FilePropertiesInfo
{
    public string Name { get; set; } = string.Empty;
    public string FullPath { get; set; } = string.Empty;
    public string ParentDirectory { get; set; } = string.Empty;
    public bool IsDirectory { get; set; }
    public string TypeDescription { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public int FileCount { get; set; }
    public int SubfolderCount { get; set; }
    public DateTimeOffset CreatedUtc { get; set; }
    public DateTimeOffset LastModifiedUtc { get; set; }
    public DateTimeOffset LastAccessedUtc { get; set; }
    public bool IsReadOnly { get; set; }
    public bool IsHidden { get; set; }
}

public sealed class FileOperationResult
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? ResultingPath { get; set; }

    public static FileOperationResult Ok(string message = "", string? path = null) =>
        new() { Success = true, Message = message, ResultingPath = path };

    public static FileOperationResult Fail(string message) =>
        new() { Success = false, Message = message };
}

public sealed class FileClipboardState
{
    public List<string> Paths { get; set; } = [];
    public bool IsCut { get; set; }
    public bool HasItems => Paths.Count > 0;
}

public sealed class StorageCategoryStat
{
    public string CategoryName { get; set; } = string.Empty;
    public long TotalBytes { get; set; }
    public int FileCount { get; set; }
    public double Percentage { get; set; }
}

public sealed class StorageAnalysisResult
{
    public string AnalyzedPath { get; set; } = string.Empty;
    public long TotalScannedBytes { get; set; }
    public int TotalFiles { get; set; }
    public int TotalFolders { get; set; }
    public int AccessDeniedFolders { get; set; }
    public List<FileSystemItem> LargestFiles { get; set; } = [];
    public List<FileSystemItem> LargestFolders { get; set; } = [];
    public List<FileSystemItem> OldFiles { get; set; } = [];
    public List<StorageCategoryStat> TypeDistribution { get; set; } = [];
    public DateTimeOffset CompletedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}
