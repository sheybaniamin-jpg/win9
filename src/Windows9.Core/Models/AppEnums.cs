namespace Windows9.Core.Models;

public enum ThemeMode
{
    Dark = 0,
    Light = 1
}

public enum LanguageCode
{
    Persian = 0, // fa-IR (RTL, initial default)
    English = 1  // en-US (LTR)
}

public enum TaskbarPosition
{
    Bottom = 0,
    Top = 1
}

public enum TaskbarAlignment
{
    Start = 0,
    Center = 1
}

public enum TaskbarSizeMode
{
    Compact = 0,
    Standard = 1,
    Large = 2
}

public enum DesktopIconSize
{
    Small = 0,
    Medium = 1,
    Large = 2
}

public enum DesktopItemKind
{
    BuiltInApp = 0,
    ExternalApplication = 1,
    File = 2,
    Folder = 3
}

public enum WindowStateMode
{
    Normal = 0,
    Minimized = 1,
    Maximized = 2
}

public enum SnapLayoutMode
{
    None = 0,
    LeftHalf = 1,
    RightHalf = 2,
    TopLeftQuarter = 3,
    TopRightQuarter = 4,
    BottomLeftQuarter = 5,
    BottomRightQuarter = 6,
    TopHalf = 7,
    BottomHalf = 8
}

public enum ReleaseChannel
{
    Stable = 0,
    Beta = 1
}

public enum NotificationSeverity
{
    Info = 0,
    Success = 1,
    Warning = 2,
    Error = 3
}

public enum FileSortField
{
    Name = 0,
    DateModified = 1,
    Type = 2,
    Size = 3
}

public enum PaintToolMode
{
    Pencil = 0,
    Brush = 1,
    Eraser = 2,
    Line = 3,
    Rectangle = 4,
    Circle = 5
}

public enum BuiltInAppId
{
    FileExplorer,
    PerformanceCenter,
    Settings,
    Calculator,
    Notepad,
    Paint,
    Calendar,
    Clock,
    ScreenshotTool,
    SystemInfo
}
