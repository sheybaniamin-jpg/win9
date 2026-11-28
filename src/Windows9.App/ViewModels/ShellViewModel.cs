using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.ViewModels;

public sealed class ShellViewModel : ObservableObject
{
    private readonly ISettingsService _settings;
    private readonly IApplicationLauncherService _launcher;
    private readonly IFileManagerService _fileManager;
    private readonly IWindowInteropPlatform _windowInterop;
    private readonly ILocalizationService _localization;
    private readonly INotificationService _notifications;

    private int _zOrderCounter = 10;
    private bool _isStartMenuOpen;
    private bool _isNotificationCenterOpen;
    private bool _isAltTabOpen;
    private bool _isFullScreen;
    private string _startSearchQuery = string.Empty;
    private ManagedWindowState? _activeWindow;

    public ShellViewModel(
        ISettingsService settings,
        IApplicationLauncherService launcher,
        IFileManagerService fileManager,
        IWindowInteropPlatform windowInterop,
        ILocalizationService localization,
        INotificationService notifications)
    {
        _settings = settings;
        _launcher = launcher;
        _fileManager = fileManager;
        _windowInterop = windowInterop;
        _localization = localization;
        _notifications = notifications;
    }

    public ObservableCollection<DesktopItem> DesktopItems { get; } = [];
    public ObservableCollection<ManagedWindowState> OpenWindows { get; } = [];
    public ObservableCollection<ExternalWindowInfo> ExternalWindows { get; } = [];
    public ObservableCollection<ApplicationEntry> AllApplications { get; } = [];
    public ObservableCollection<ApplicationEntry> PinnedStartApps { get; } = [];
    public ObservableCollection<ApplicationEntry> PinnedTaskbarApps { get; } = [];
    public ObservableCollection<ApplicationEntry> RecentApps { get; } = [];
    public ObservableCollection<ApplicationEntry> FrequentApps { get; } = [];
    public ObservableCollection<ApplicationEntry> SearchResultApps { get; } = [];
    public ObservableCollection<FileSystemItem> SearchResultFiles { get; } = [];

    public bool IsStartMenuOpen
    {
        get => _isStartMenuOpen;
        set
        {
            if (SetProperty(ref _isStartMenuOpen, value) && value)
            {
                IsNotificationCenterOpen = false;
                IsAltTabOpen = false;
            }
        }
    }

    public bool IsNotificationCenterOpen
    {
        get => _isNotificationCenterOpen;
        set
        {
            if (SetProperty(ref _isNotificationCenterOpen, value) && value)
            {
                IsStartMenuOpen = false;
                IsAltTabOpen = false;
                _notifications.MarkAllRead();
            }
        }
    }

    public bool IsAltTabOpen
    {
        get => _isAltTabOpen;
        set => SetProperty(ref _isAltTabOpen, value);
    }

    public bool IsFullScreen
    {
        get => _isFullScreen;
        set => SetProperty(ref _isFullScreen, value);
    }

    public string StartSearchQuery
    {
        get => _startSearchQuery;
        set => SetProperty(ref _startSearchQuery, value);
    }

    public ManagedWindowState? ActiveWindow
    {
        get => _activeWindow;
        private set => SetProperty(ref _activeWindow, value);
    }

    public event EventHandler<ManagedWindowState>? WindowOpened;
    public event EventHandler<string>? WindowClosed;
    public event EventHandler? WindowsLayoutChanged;

    public async Task InitializeShellAsync()
    {
        await RefreshApplicationsAsync(forceRefresh: true);
        await LoadDesktopItemsAsync();
        RefreshExternalWindows(App.MainWindowHandle);
    }

    public async Task LoadDesktopItemsAsync()
    {
        var saved = await _settings.LoadDesktopItemsAsync();
        var userDesktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);

        if (saved.Count == 0)
        {
            saved = CreateDefaultDesktopItems(userDesktopDir);
            await _settings.SaveDesktopItemsAsync(saved);
        }
        else
        {
            // Sync any newly created real files/folders on the user's Desktop directory
            if (!string.IsNullOrWhiteSpace(userDesktopDir) && Directory.Exists(userDesktopDir))
            {
                var knownPaths = saved.Select(i => i.TargetPath).ToHashSet(StringComparer.OrdinalIgnoreCase);
                var nextRow = saved.Count;
                foreach (var entry in Directory.EnumerateFileSystemEntries(userDesktopDir).Take(24))
                {
                    var name = System.IO.Path.GetFileName(entry);
                    if (name.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase) || knownPaths.Contains(entry))
                    {
                        continue;
                    }

                    var isDir = Directory.Exists(entry);
                    saved.Add(new DesktopItem
                    {
                        Name = System.IO.Path.GetFileNameWithoutExtension(entry),
                        Kind = isDir ? DesktopItemKind.Folder : (entry.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase) || entry.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? DesktopItemKind.ExternalApplication : DesktopItemKind.File),
                        TargetPath = entry,
                        IconGlyph = isDir ? "\uE8B7" : "\uE8A5",
                        GridColumn = nextRow / 6,
                        GridRow = nextRow % 6,
                        PosX = 20 + (nextRow / 6) * 108,
                        PosY = 20 + (nextRow % 6) * 104,
                        TargetExists = true
                    });
                    nextRow++;
                }
            }
        }

        DesktopItems.Clear();
        foreach (var item in saved)
        {
            item.TargetExists = item.Kind == DesktopItemKind.BuiltInApp
                || (!string.IsNullOrWhiteSpace(item.TargetPath) && (File.Exists(item.TargetPath) || Directory.Exists(item.TargetPath)));
            DesktopItems.Add(item);
        }
    }

    public async Task SaveDesktopLayoutAsync()
    {
        await _settings.SaveDesktopItemsAsync(DesktopItems);
    }

    public async Task AlignDesktopIconsToGridAsync()
    {
        const double cellW = 108;
        const double cellH = 104;
        const int rowsPerColumn = 6;

        for (var i = 0; i < DesktopItems.Count; i++)
        {
            var col = i / rowsPerColumn;
            var row = i % rowsPerColumn;
            DesktopItems[i].GridColumn = col;
            DesktopItems[i].GridRow = row;
            DesktopItems[i].PosX = 20 + col * cellW;
            DesktopItems[i].PosY = 20 + row * cellH;
        }

        await SaveDesktopLayoutAsync();
    }

    public async Task<DesktopItem?> AddDesktopShortcutForPathAsync(string targetPath, string? customName = null)
    {
        if (string.IsNullOrWhiteSpace(targetPath) || (!File.Exists(targetPath) && !Directory.Exists(targetPath)))
        {
            return null;
        }

        var isDir = Directory.Exists(targetPath);
        var idx = DesktopItems.Count;
        var item = new DesktopItem
        {
            Name = string.IsNullOrWhiteSpace(customName)
                ? (isDir ? new DirectoryInfo(targetPath).Name : System.IO.Path.GetFileNameWithoutExtension(targetPath))
                : customName.Trim(),
            Kind = isDir ? DesktopItemKind.Folder : (targetPath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) || targetPath.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase) ? DesktopItemKind.ExternalApplication : DesktopItemKind.File),
            TargetPath = targetPath,
            IconGlyph = isDir ? "\uE8B7" : (targetPath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? "\uE756" : "\uE8A5"),
            GridColumn = idx / 6,
            GridRow = idx % 6,
            PosX = 20 + (idx / 6) * 108,
            PosY = 20 + (idx % 6) * 104,
            TargetExists = true
        };

        DesktopItems.Add(item);
        await SaveDesktopLayoutAsync();
        return item;
    }

    public async Task RemoveDesktopItemAsync(DesktopItem item)
    {
        DesktopItems.Remove(item);
        await SaveDesktopLayoutAsync();
    }

    public async Task RefreshApplicationsAsync(bool forceRefresh = false)
    {
        var all = await _launcher.GetAllApplicationsAsync(forceRefresh);
        var pinnedStart = await _launcher.GetPinnedStartApplicationsAsync();
        var pinnedTaskbar = await _launcher.GetPinnedTaskbarApplicationsAsync();
        var recent = await _launcher.GetRecentApplicationsAsync(6);
        var frequent = await _launcher.GetFrequentApplicationsAsync(6);

        ReplaceCollection(AllApplications, all);
        ReplaceCollection(PinnedStartApps, pinnedStart);
        ReplaceCollection(PinnedTaskbarApps, pinnedTaskbar);
        ReplaceCollection(RecentApps, recent);
        ReplaceCollection(FrequentApps, frequent);
    }

    public async Task ExecuteStartSearchAsync(string query)
    {
        StartSearchQuery = query;
        var apps = await _launcher.SearchApplicationsAsync(query);
        ReplaceCollection(SearchResultApps, apps.Take(24));

        SearchResultFiles.Clear();
        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
        {
            return;
        }

        var searchRoots = new List<string>
        {
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
        };
        searchRoots.AddRange(_settings.Current.ApprovedSearchLocations);

        var fileHits = new List<FileSystemItem>();
        foreach (var root in searchRoots.Where(Directory.Exists).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var found = await _fileManager.SearchAsync(root, query, maxResults: 12);
            fileHits.AddRange(found);
            if (fileHits.Count >= 18) break;
        }

        ReplaceCollection(SearchResultFiles, fileHits.Take(18));
    }

    public async Task LaunchApplicationAsync(ApplicationEntry app, string? initialParameter = null)
    {
        IsStartMenuOpen = false;
        if (app.IsBuiltIn && !string.IsNullOrWhiteSpace(app.BuiltInAppKey))
        {
            await _launcher.LaunchApplicationAsync(app);
            OpenBuiltInWindow(app.BuiltInAppKey, initialParameter);
            await RefreshApplicationsAsync(forceRefresh: false);
            return;
        }

        var result = await _launcher.LaunchApplicationAsync(app);
        if (!result.Success)
        {
            _notifications.Publish(_localization.Get("Start.Title"), result.Message, NotificationSeverity.Error, app.DisplayName);
        }
        else
        {
            await RefreshApplicationsAsync(forceRefresh: false);
        }
    }

    public async Task OpenDesktopItemAsync(DesktopItem item)
    {
        if (item.Kind == DesktopItemKind.BuiltInApp && !string.IsNullOrWhiteSpace(item.BuiltInAppKey))
        {
            OpenBuiltInWindow(item.BuiltInAppKey, item.TargetPath);
            return;
        }

        if (item.Kind == DesktopItemKind.Folder && Directory.Exists(item.TargetPath))
        {
            OpenBuiltInWindow(nameof(BuiltInAppId.FileExplorer), item.TargetPath);
            return;
        }

        if (File.Exists(item.TargetPath))
        {
            var res = await _fileManager.OpenFileAsync(item.TargetPath);
            if (!res.Success)
            {
                _notifications.Publish(item.Name, res.Message, NotificationSeverity.Error);
            }
        }
        else
        {
            item.TargetExists = false;
            _notifications.Publish(item.Name, $"Target no longer exists: {item.TargetPath}", NotificationSeverity.Warning);
        }
    }

    public ManagedWindowState OpenBuiltInWindow(string appKey, string? initialParameter = null)
    {
        IsStartMenuOpen = false;
        IsNotificationCenterOpen = false;

        // Reuse existing single-instance settings/performance windows unless FileExplorer/Notepad
        if (appKey is nameof(BuiltInAppId.Settings) or nameof(BuiltInAppId.PerformanceCenter) or nameof(BuiltInAppId.SystemInfo))
        {
            var existing = OpenWindows.FirstOrDefault(w => w.AppKey.Equals(appKey, StringComparison.OrdinalIgnoreCase));
            if (existing is not null)
            {
                FocusWindow(existing.WindowId);
                return existing;
            }
        }

        var offset = (OpenWindows.Count % 6) * 28;
        var (titleKey, glyph, width, height) = GetBuiltInAppMetadata(appKey);

        var state = new ManagedWindowState
        {
            AppKey = appKey,
            Title = _localization.Get(titleKey),
            IconGlyph = glyph,
            Left = 72 + offset,
            Top = 44 + offset,
            Width = width,
            Height = height,
            RestoreLeft = 72 + offset,
            RestoreTop = 44 + offset,
            RestoreWidth = width,
            RestoreHeight = height,
            ZIndex = ++_zOrderCounter,
            IsActive = true,
            State = WindowStateMode.Normal,
            InitialParameter = initialParameter
        };

        foreach (var w in OpenWindows) w.IsActive = false;
        OpenWindows.Add(state);
        ActiveWindow = state;
        WindowOpened?.Invoke(this, state);
        WindowsLayoutChanged?.Invoke(this, EventArgs.Empty);
        return state;
    }

    public void FocusWindow(string windowId)
    {
        var target = OpenWindows.FirstOrDefault(w => w.WindowId == windowId);
        if (target is null) return;

        if (target.State == WindowStateMode.Minimized)
        {
            target.State = WindowStateMode.Normal;
        }

        foreach (var w in OpenWindows) w.IsActive = false;
        target.IsActive = true;
        target.ZIndex = ++_zOrderCounter;
        ActiveWindow = target;
        WindowsLayoutChanged?.Invoke(this, EventArgs.Empty);
    }

    public void MinimizeWindow(string windowId)
    {
        var target = OpenWindows.FirstOrDefault(w => w.WindowId == windowId);
        if (target is null) return;

        target.State = WindowStateMode.Minimized;
        target.IsActive = false;
        ActiveWindow = OpenWindows.Where(w => w.State != WindowStateMode.Minimized).OrderByDescending(w => w.ZIndex).FirstOrDefault();
        if (ActiveWindow is not null) ActiveWindow.IsActive = true;
        WindowsLayoutChanged?.Invoke(this, EventArgs.Empty);
    }

    public void ToggleMaximizeWindow(string windowId, double viewportWidth, double viewportHeight)
    {
        var target = OpenWindows.FirstOrDefault(w => w.WindowId == windowId);
        if (target is null) return;

        if (target.State == WindowStateMode.Maximized)
        {
            target.State = WindowStateMode.Normal;
            target.SnapLayout = SnapLayoutMode.None;
            target.Left = target.RestoreLeft;
            target.Top = target.RestoreTop;
            target.Width = target.RestoreWidth;
            target.Height = target.RestoreHeight;
        }
        else
        {
            if (target.State == WindowStateMode.Normal && target.SnapLayout == SnapLayoutMode.None)
            {
                target.RestoreLeft = target.Left;
                target.RestoreTop = target.Top;
                target.RestoreWidth = target.Width;
                target.RestoreHeight = target.Height;
            }
            target.State = WindowStateMode.Maximized;
            target.SnapLayout = SnapLayoutMode.None;
            target.Left = 0;
            target.Top = 0;
            target.Width = Math.Max(480, viewportWidth);
            target.Height = Math.Max(320, viewportHeight);
        }

        FocusWindow(windowId);
    }

    public void ApplySnapLayout(string windowId, SnapLayoutMode snap, double viewportWidth, double viewportHeight)
    {
        var target = OpenWindows.FirstOrDefault(w => w.WindowId == windowId);
        if (target is null) return;

        if (target.State == WindowStateMode.Normal && target.SnapLayout == SnapLayoutMode.None)
        {
            target.RestoreLeft = target.Left;
            target.RestoreTop = target.Top;
            target.RestoreWidth = target.Width;
            target.RestoreHeight = target.Height;
        }

        var w = Math.Max(480, viewportWidth);
        var h = Math.Max(320, viewportHeight);
        target.State = WindowStateMode.Normal;
        target.SnapLayout = snap;

        switch (snap)
        {
            case SnapLayoutMode.LeftHalf:
                target.Left = 0; target.Top = 0; target.Width = w / 2; target.Height = h; break;
            case SnapLayoutMode.RightHalf:
                target.Left = w / 2; target.Top = 0; target.Width = w / 2; target.Height = h; break;
            case SnapLayoutMode.TopHalf:
                target.Left = 0; target.Top = 0; target.Width = w; target.Height = h / 2; break;
            case SnapLayoutMode.BottomHalf:
                target.Left = 0; target.Top = h / 2; target.Width = w; target.Height = h / 2; break;
            case SnapLayoutMode.TopLeftQuarter:
                target.Left = 0; target.Top = 0; target.Width = w / 2; target.Height = h / 2; break;
            case SnapLayoutMode.TopRightQuarter:
                target.Left = w / 2; target.Top = 0; target.Width = w / 2; target.Height = h / 2; break;
            case SnapLayoutMode.BottomLeftQuarter:
                target.Left = 0; target.Top = h / 2; target.Width = w / 2; target.Height = h / 2; break;
            case SnapLayoutMode.BottomRightQuarter:
                target.Left = w / 2; target.Top = h / 2; target.Width = w / 2; target.Height = h / 2; break;
        }

        FocusWindow(windowId);
    }

    public void CloseWindow(string windowId)
    {
        var target = OpenWindows.FirstOrDefault(w => w.WindowId == windowId);
        if (target is null) return;

        OpenWindows.Remove(target);
        ActiveWindow = OpenWindows.Where(w => w.State != WindowStateMode.Minimized).OrderByDescending(w => w.ZIndex).FirstOrDefault();
        if (ActiveWindow is not null) ActiveWindow.IsActive = true;
        WindowClosed?.Invoke(this, windowId);
        WindowsLayoutChanged?.Invoke(this, EventArgs.Empty);
    }

    public void CloseActiveWindow()
    {
        if (ActiveWindow is not null)
        {
            CloseWindow(ActiveWindow.WindowId);
        }
    }

    public void MinimizeAllWindows()
    {
        var anyVisible = OpenWindows.Any(w => w.State != WindowStateMode.Minimized);
        foreach (var w in OpenWindows)
        {
            w.State = anyVisible ? WindowStateMode.Minimized : WindowStateMode.Normal;
            w.IsActive = false;
        }

        if (!anyVisible && OpenWindows.Count > 0)
        {
            FocusWindow(OpenWindows.OrderByDescending(w => w.ZIndex).First().WindowId);
            return;
        }

        ActiveWindow = null;
        WindowsLayoutChanged?.Invoke(this, EventArgs.Empty);
    }

    public void CycleNextWindow()
    {
        if (OpenWindows.Count == 0) return;
        var ordered = OpenWindows.OrderByDescending(w => w.ZIndex).ToList();
        var next = ordered.Count > 1 ? ordered[1] : ordered[0];
        FocusWindow(next.WindowId);
    }

    public void RefreshExternalWindows(nint mainWindowHandle)
    {
        var external = _windowInterop.GetExternalTopLevelWindows(mainWindowHandle);
        ReplaceCollection(ExternalWindows, external);
    }

    public void ActivateExternalWindow(ExternalWindowInfo info)
    {
        _windowInterop.ActivateExternalWindow(info.Handle);
    }

    private List<DesktopItem> CreateDefaultDesktopItems(string userDesktopDir)
    {
        var list = new List<DesktopItem>
        {
            new() { Name = _localization.Get("App.FileExplorer"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.FileExplorer), IconGlyph = "\uEC50", GridColumn = 0, GridRow = 0, PosX = 20, PosY = 20 },
            new() { Name = _localization.Get("App.PerformanceCenter"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.PerformanceCenter), IconGlyph = "\uE9D9", GridColumn = 0, GridRow = 1, PosX = 20, PosY = 124 },
            new() { Name = _localization.Get("App.Settings"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.Settings), IconGlyph = "\uE713", GridColumn = 0, GridRow = 2, PosX = 20, PosY = 228 },
            new() { Name = _localization.Get("App.Notepad"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.Notepad), IconGlyph = "\uE70B", GridColumn = 0, GridRow = 3, PosX = 20, PosY = 332 },
            new() { Name = _localization.Get("App.Calculator"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.Calculator), IconGlyph = "\uE8EF", GridColumn = 0, GridRow = 4, PosX = 20, PosY = 436 },
            new() { Name = _localization.Get("App.SystemInfo"), Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.SystemInfo), IconGlyph = "\uE946", GridColumn = 0, GridRow = 5, PosX = 20, PosY = 540 }
        };

        if (!string.IsNullOrWhiteSpace(userDesktopDir) && Directory.Exists(userDesktopDir))
        {
            var idx = list.Count;
            foreach (var entry in Directory.EnumerateFileSystemEntries(userDesktopDir).Take(12))
            {
                var name = System.IO.Path.GetFileName(entry);
                if (name.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) continue;
                var isDir = Directory.Exists(entry);
                list.Add(new DesktopItem
                {
                    Name = isDir ? name : System.IO.Path.GetFileNameWithoutExtension(entry),
                    Kind = isDir ? DesktopItemKind.Folder : DesktopItemKind.File,
                    TargetPath = entry,
                    IconGlyph = isDir ? "\uE8B7" : "\uE8A5",
                    GridColumn = idx / 6,
                    GridRow = idx % 6,
                    PosX = 20 + (idx / 6) * 108,
                    PosY = 20 + (idx % 6) * 104
                });
                idx++;
            }
        }

        return list;
    }

    private static (string TitleKey, string Glyph, double Width, double Height) GetBuiltInAppMetadata(string appKey) => appKey switch
    {
        nameof(BuiltInAppId.FileExplorer) => ("App.FileExplorer", "\uEC50", 1040, 640),
        nameof(BuiltInAppId.PerformanceCenter) => ("App.PerformanceCenter", "\uE9D9", 1060, 660),
        nameof(BuiltInAppId.Settings) => ("App.Settings", "\uE713", 980, 640),
        nameof(BuiltInAppId.Calculator) => ("App.Calculator", "\uE8EF", 440, 600),
        nameof(BuiltInAppId.Notepad) => ("App.Notepad", "\uE70B", 820, 560),
        nameof(BuiltInAppId.Paint) => ("App.Paint", "\uE790", 980, 640),
        nameof(BuiltInAppId.Calendar) => ("App.Calendar", "\uE787", 880, 600),
        nameof(BuiltInAppId.Clock) => ("App.Clock", "\uE823", 680, 520),
        nameof(BuiltInAppId.ScreenshotTool) => ("App.ScreenshotTool", "\uE722", 820, 580),
        nameof(BuiltInAppId.SystemInfo) => ("App.SystemInfo", "\uE946", 760, 540),
        _ => ("Product.Name", "\uE737", 860, 560)
    };

    private static void ReplaceCollection<T>(ObservableCollection<T> target, IEnumerable<T> items)
    {
        target.Clear();
        foreach (var item in items)
        {
            target.Add(item);
        }
    }
}
