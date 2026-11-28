namespace Windows9.Core.Models;

public sealed class DesktopItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("N");
    public string Name { get; set; } = string.Empty;
    public DesktopItemKind Kind { get; set; }
    public string TargetPath { get; set; } = string.Empty;
    public string? BuiltInAppKey { get; set; }
    public string IconGlyph { get; set; } = "\uE8A5";
    public int GridColumn { get; set; }
    public int GridRow { get; set; }
    public double PosX { get; set; }
    public double PosY { get; set; }
    public bool IsSelected { get; set; }
    public bool TargetExists { get; set; } = true;
}

public sealed class ApplicationEntry
{
    public string Id { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string ExecutablePath { get; set; } = string.Empty;
    public string? Arguments { get; set; }
    public string? WorkingDirectory { get; set; }
    public string? ShortcutFilePath { get; set; }
    public string? Category { get; set; }
    public string IconGlyph { get; set; } = "\uE737";
    public bool IsBuiltIn { get; set; }
    public string? BuiltInAppKey { get; set; }
    public bool IsPinnedStart { get; set; }
    public int PinnedOrder { get; set; }
    public bool IsPinnedTaskbar { get; set; }
    public int LaunchCount { get; set; }
    public DateTimeOffset? LastLaunchedUtc { get; set; }
    public bool TargetExists { get; set; } = true;
}

public sealed class ManagedWindowState
{
    public string WindowId { get; set; } = Guid.NewGuid().ToString("N");
    public string AppKey { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string IconGlyph { get; set; } = "\uE737";
    public double Left { get; set; } = 120;
    public double Top { get; set; } = 64;
    public double Width { get; set; } = 960;
    public double Height { get; set; } = 620;
    public double RestoreLeft { get; set; } = 120;
    public double RestoreTop { get; set; } = 64;
    public double RestoreWidth { get; set; } = 960;
    public double RestoreHeight { get; set; } = 620;
    public int ZIndex { get; set; } = 1;
    public bool IsActive { get; set; }
    public WindowStateMode State { get; set; } = WindowStateMode.Normal;
    public SnapLayoutMode SnapLayout { get; set; } = SnapLayoutMode.None;
    public string? InitialParameter { get; set; }
}

/// <summary>
/// Represents a genuine external host Windows HWND window discovered via Win32 EnumWindows.
/// Kept strictly distinct from internal Windows 9 managed windows.
/// </summary>
public sealed class ExternalWindowInfo
{
    public nint Handle { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ProcessName { get; set; } = string.Empty;
    public int ProcessId { get; set; }
    public bool IsMinimized { get; set; }
}
