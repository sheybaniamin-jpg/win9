using System.Reflection;

namespace Windows9.Core.Constants;

/// <summary>
/// Single source of truth for official Windows 9 Performance Edition product metadata.
/// The version displayed in UI always reflects the compiled assembly version (9.0.0 Build 9000).
/// </summary>
public static class ProductInfo
{
    public const string ProductName = "Windows 9 Performance Edition";
    public const string ShortName = "Windows 9";
    public const string Architecture = "x64";
    public const string Platform = "Windows Desktop";
    public const string AppDataFolderName = "Windows9Performance";

    public const int DefaultMajor = 9;
    public const int DefaultMinor = 0;
    public const int DefaultPatch = 0;
    public const int DefaultBuild = 9000;

    public static Version AssemblyVersion =>
        Assembly.GetEntryAssembly()?.GetName().Version
        ?? typeof(ProductInfo).Assembly.GetName().Version
        ?? new Version(DefaultMajor, DefaultMinor, DefaultPatch, DefaultBuild);

    public static string VersionString
    {
        get
        {
            var v = AssemblyVersion;
            return $"{v.Major}.{v.Minor}.{Math.Max(v.Build, 0)}";
        }
    }

    public static int BuildNumber
    {
        get
        {
            var v = AssemblyVersion;
            return v.Revision > 0 ? v.Revision : DefaultBuild;
        }
    }

    public static string FullVersionDisplay => $"{ProductName} {VersionString} Build {BuildNumber} ({Architecture})";

    public static string AppDataRoot
    {
        get
        {
            var localAppData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(localAppData))
            {
                localAppData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".local", "share");
            }
            return Path.Combine(localAppData, AppDataFolderName);
        }
    }

    public static string DatabasePath => Path.Combine(AppDataRoot, "Data", "windows9.db");
    public static string BackupsDirectory => Path.Combine(AppDataRoot, "Backups");
    public static string UpdatesDirectory => Path.Combine(AppDataRoot, "Updates");
    public static string LogsDirectory => Path.Combine(AppDataRoot, "Logs");
    public static string AutosaveDirectory => Path.Combine(AppDataRoot, "Autosave");
}
