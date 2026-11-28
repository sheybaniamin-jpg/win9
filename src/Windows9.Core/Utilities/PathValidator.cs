namespace Windows9.Core.Utilities;

/// <summary>
/// Security validation utilities for file paths, file names, executables, and update URLs.
/// Prevents command injection, path traversal, and invalid OS filenames.
/// </summary>
public static class PathValidator
{
    private static readonly HashSet<string> AllowedExecutableExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".exe", ".lnk", ".appref-ms", ".msc"
    };

    private static readonly HashSet<string> AllowedMsSettingsPrefixes = new(StringComparer.OrdinalIgnoreCase)
    {
        "ms-settings:"
    };

    private static readonly char[] InvalidFileNameChars = Path.GetInvalidFileNameChars()
        .Concat(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
        .Distinct()
        .ToArray();

    public static bool IsValidFileOrFolderName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return false;
        }

        var trimmed = name.Trim();
        if (trimmed is "." or ".." || trimmed.EndsWith('.') || trimmed.EndsWith(' '))
        {
            return false;
        }

        if (trimmed.IndexOfAny(InvalidFileNameChars) >= 0)
        {
            return false;
        }

        // Windows reserved device names
        var baseName = Path.GetFileNameWithoutExtension(trimmed).ToUpperInvariant();
        return baseName is not ("CON" or "PRN" or "AUX" or "NUL"
            or "COM1" or "COM2" or "COM3" or "COM4" or "COM5" or "COM6" or "COM7" or "COM8" or "COM9"
            or "LPT1" or "LPT2" or "LPT3" or "LPT4" or "LPT5" or "LPT6" or "LPT7" or "LPT8" or "LPT9");
    }

    public static bool IsSafeExistingPath(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return false;
        }

        try
        {
            var full = Path.GetFullPath(path);
            return File.Exists(full) || Directory.Exists(full);
        }
        catch
        {
            return false;
        }
    }

    public static bool IsValidatedExecutablePath(string? path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return false;
        }

        // Reject shell metacharacters / command chaining attempts
        if (path.Contains("&&", StringComparison.Ordinal) ||
            path.Contains("||", StringComparison.Ordinal) ||
            path.Contains('|') ||
            path.Contains(';') ||
            path.Contains('\r') ||
            path.Contains('\n'))
        {
            return false;
        }

        try
        {
            var full = Path.GetFullPath(path.Trim('"'));
            var ext = Path.GetExtension(full);
            return AllowedExecutableExtensions.Contains(ext) && File.Exists(full);
        }
        catch
        {
            return false;
        }
    }

    public static bool IsValidHttpsUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return false;
        }

        return Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)
               && uri.Scheme.Equals(Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)
               && !string.IsNullOrWhiteSpace(uri.Host);
    }

    public static bool IsValidWindowsSettingsUri(string? uri)
    {
        if (string.IsNullOrWhiteSpace(uri))
        {
            return false;
        }

        var trimmed = uri.Trim();
        if (!AllowedMsSettingsPrefixes.Any(p => trimmed.StartsWith(p, StringComparison.OrdinalIgnoreCase)))
        {
            return false;
        }

        return trimmed.All(c => char.IsLetterOrDigit(c) || c is '-' or ':' or '_' or '/');
    }

    public static bool IsSafeZipExtractDestination(string destinationDirectory, string entryFullName, out string resolvedTargetPath)
    {
        resolvedTargetPath = string.Empty;
        try
        {
            var fullRoot = Path.GetFullPath(destinationDirectory);
            if (!fullRoot.EndsWith(Path.DirectorySeparatorChar))
            {
                fullRoot += Path.DirectorySeparatorChar;
            }

            var candidate = Path.GetFullPath(Path.Combine(fullRoot, entryFullName));
            if (!candidate.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            resolvedTargetPath = candidate;
            return true;
        }
        catch
        {
            return false;
        }
    }
}
