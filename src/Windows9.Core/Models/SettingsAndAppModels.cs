namespace Windows9.Core.Models;

public sealed class UserPreferences
{
    public ThemeMode Theme { get; set; } = ThemeMode.Dark;
    public LanguageCode Language { get; set; } = LanguageCode.Persian; // Initial default per specification
    public string AccentColorHex { get; set; } = "#0F6CBD";
    public string WallpaperPath { get; set; } = "win9-horizon-dark.png";
    public bool StartFullScreen { get; set; } = false;

    // Taskbar settings
    public TaskbarPosition TaskbarPosition { get; set; } = TaskbarPosition.Bottom;
    public TaskbarSizeMode TaskbarSize { get; set; } = TaskbarSizeMode.Standard;
    public double TaskbarTransparency { get; set; } = 0.88;
    public bool TaskbarAutoHide { get; set; } = false;
    public TaskbarAlignment TaskbarAlignment { get; set; } = TaskbarAlignment.Start;

    // Desktop settings
    public DesktopIconSize DesktopIconSize { get; set; } = DesktopIconSize.Medium;
    public bool DesktopSnapToGrid { get; set; } = true;
    public bool ShowDesktopIcons { get; set; } = true;

    // Performance settings
    public int PerformancePollingIntervalMs { get; set; } = 2000;

    // Notifications & Sound
    public bool DoNotDisturb { get; set; } = false;
    public bool EnableNotificationSounds { get; set; } = true;

    // Account profile (local Windows 9 workspace preferences)
    public string AccountDisplayName { get; set; } = Environment.UserName;
    public string AvatarInitials { get; set; } = string.IsNullOrWhiteSpace(Environment.UserName)
        ? "W9"
        : Environment.UserName[..Math.Min(2, Environment.UserName.Length)].ToUpperInvariant();
    public string? CustomAvatarPath { get; set; }

    // Privacy
    public bool SaveRecentFilesHistory { get; set; } = true;
    public bool SaveAppLaunchHistory { get; set; } = true;
    public bool AllowLocalDiagnosticsLog { get; set; } = true;

    // Updates
    public string UpdateFeedUrl { get; set; } = string.Empty; // Unconfigured until user/admin connects a real HTTPS endpoint
    public ReleaseChannel UpdateChannel { get; set; } = ReleaseChannel.Stable;
    public bool CheckUpdatesOnStartup { get; set; } = false;

    // Approved search directories (in addition to standard user folders)
    public List<string> ApprovedSearchLocations { get; set; } = [];
}

public sealed class CalendarEventItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateOnly Date { get; set; } = DateOnly.FromDateTime(DateTime.Today);
    public TimeOnly StartTime { get; set; } = new(9, 0);
    public TimeOnly EndTime { get; set; } = new(10, 0);
    public string ColorHex { get; set; } = "#0F6CBD";
    public DateTimeOffset CreatedUtc { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class AlarmItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Label { get; set; } = string.Empty;
    public TimeOnly Time { get; set; } = new(8, 0);
    public bool IsEnabled { get; set; } = true;
    public DateOnly? LastTriggeredDate { get; set; }
}

public sealed class NotificationItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Source { get; set; } = "Windows 9";
    public NotificationSeverity Severity { get; set; } = NotificationSeverity.Info;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public bool IsRead { get; set; }
}

public sealed class CalculatorHistoryItem
{
    public string Expression { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public DateTimeOffset TimestampUtc { get; set; } = DateTimeOffset.UtcNow;
}
