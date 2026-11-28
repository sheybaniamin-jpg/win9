using System.Text.Json.Serialization;

namespace Windows9.Core.Models;

public sealed record SemanticVersionInfo(int Major, int Minor, int Patch, int Build = 0) : IComparable<SemanticVersionInfo>
{
    public int CompareTo(SemanticVersionInfo? other)
    {
        if (other is null) return 1;
        var cmp = Major.CompareTo(other.Major);
        if (cmp != 0) return cmp;
        cmp = Minor.CompareTo(other.Minor);
        if (cmp != 0) return cmp;
        cmp = Patch.CompareTo(other.Patch);
        if (cmp != 0) return cmp;
        return Build.CompareTo(other.Build);
    }

    public override string ToString() => Build > 0 ? $"{Major}.{Minor}.{Patch} (Build {Build})" : $"{Major}.{Minor}.{Patch}";
}

public sealed class ReleaseManifest
{
    [JsonPropertyName("product")]
    public string Product { get; set; } = string.Empty;

    [JsonPropertyName("version")]
    public string Version { get; set; } = string.Empty;

    [JsonPropertyName("build")]
    public int Build { get; set; }

    [JsonPropertyName("architecture")]
    public string Architecture { get; set; } = string.Empty;

    [JsonPropertyName("channel")]
    public string Channel { get; set; } = "stable";

    [JsonPropertyName("releaseDate")]
    public string ReleaseDate { get; set; } = string.Empty;

    [JsonPropertyName("minimumSupportedVersion")]
    public string MinimumSupportedVersion { get; set; } = string.Empty;

    [JsonPropertyName("downloadUrl")]
    public string DownloadUrl { get; set; } = string.Empty;

    [JsonPropertyName("sha256")]
    public string Sha256 { get; set; } = string.Empty;

    [JsonPropertyName("releaseNotesUrl")]
    public string ReleaseNotesUrl { get; set; } = string.Empty;

    [JsonPropertyName("releaseNotesSummary")]
    public string ReleaseNotesSummary { get; set; } = string.Empty;
}

public enum UpdateCheckStatus
{
    NotConfigured = 0,
    UpToDate = 1,
    UpdateAvailable = 2,
    MinimumVersionNotMet = 3,
    InvalidManifest = 4,
    NetworkError = 5
}

public sealed class UpdateCheckResult
{
    public UpdateCheckStatus Status { get; set; }
    public string Message { get; set; } = string.Empty;
    public ReleaseManifest? Manifest { get; set; }
    public string CurrentVersion { get; set; } = string.Empty;
    public int CurrentBuild { get; set; }
    public DateTimeOffset CheckedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class UpdateDownloadProgress
{
    public long BytesReceived { get; set; }
    public long? TotalBytes { get; set; }
    public double ProgressPercent => TotalBytes is > 0
        ? Math.Min(100.0, Math.Round((double)BytesReceived / TotalBytes.Value * 100.0, 1))
        : 0;
    public string StatusMessage { get; set; } = string.Empty;
}

public sealed class UpdateHistoryEntry
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string FromVersion { get; set; } = string.Empty;
    public string ToVersion { get; set; } = string.Empty;
    public int ToBuild { get; set; }
    public string Channel { get; set; } = "Stable";
    public string Status { get; set; } = string.Empty; // Succeeded, Failed, RolledBack, VerifiedLocal
    public string Notes { get; set; } = string.Empty;
    public DateTimeOffset TimestampUtc { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class UpdateApplyResult
{
    public bool Success { get; set; }
    public bool RolledBack { get; set; }
    public string Message { get; set; } = string.Empty;
    public string? BackupDirectory { get; set; }
}
