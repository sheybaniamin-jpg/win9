using Windows9.Core.Models;

namespace Windows9.Core.Utilities;

public static class VersionComparer
{
    public static bool TryParse(string? versionText, out SemanticVersionInfo? result, int build = 0)
    {
        result = null;
        if (string.IsNullOrWhiteSpace(versionText))
        {
            return false;
        }

        var trimmed = versionText.Trim();
        if (trimmed.StartsWith('v') || trimmed.StartsWith('V'))
        {
            trimmed = trimmed[1..];
        }

        // Strip optional +build or -prerelease metadata for base SemVer comparison
        var plusIdx = trimmed.IndexOf('+');
        if (plusIdx >= 0)
        {
            trimmed = trimmed[..plusIdx];
        }

        var dashIdx = trimmed.IndexOf('-');
        if (dashIdx >= 0)
        {
            trimmed = trimmed[..dashIdx];
        }

        var parts = trimmed.Split('.');
        if (parts.Length < 2 || parts.Length > 4)
        {
            return false;
        }

        if (!int.TryParse(parts[0], out var major) || major < 0) return false;
        if (!int.TryParse(parts[1], out var minor) || minor < 0) return false;

        var patch = 0;
        if (parts.Length >= 3 && (!int.TryParse(parts[2], out patch) || patch < 0))
        {
            return false;
        }

        var parsedBuild = build;
        if (parts.Length == 4 && int.TryParse(parts[3], out var b) && b >= 0 && build == 0)
        {
            parsedBuild = b;
        }

        result = new SemanticVersionInfo(major, minor, patch, parsedBuild);
        return true;
    }

    public static bool IsNewerVersion(string currentVersion, int currentBuild, string candidateVersion, int candidateBuild)
    {
        if (!TryParse(currentVersion, out var current, currentBuild) ||
            !TryParse(candidateVersion, out var candidate, candidateBuild) ||
            current is null || candidate is null)
        {
            return false;
        }

        return candidate.CompareTo(current) > 0;
    }

    public static bool MeetsMinimumVersion(string currentVersion, string? minimumVersion)
    {
        if (string.IsNullOrWhiteSpace(minimumVersion))
        {
            return true;
        }

        if (!TryParse(currentVersion, out var current) ||
            !TryParse(minimumVersion, out var min) ||
            current is null || min is null)
        {
            return false;
        }

        return current.CompareTo(min) >= 0;
    }
}
