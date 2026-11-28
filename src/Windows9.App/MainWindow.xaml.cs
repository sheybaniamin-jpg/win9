using System.Diagnostics;
using Microsoft.UI.Input;
using Microsoft.UI.Windowing;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media.Imaging;
using Windows.System;
using Windows.UI.Core;
using Windows9.App.Controls;
using Windows9.App.Helpers;
using Windows9.App.ViewModels;
using Windows9.App.Views;
using Windows9.App.Views.Apps;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App;

public sealed partial class MainWindow : Window
{
    private readonly ShellViewModel _shell;
    private readonly ISettingsService _settings;
    private readonly ILocalizationService _loc;
    private readonly IPersonalizationService _personalization;
    private readonly INotificationService _notifications;
    private readonly IFileSystemPlatform _fileSystem;

    private readonly Dictionary<string, ManagedWindowControl> _windowControls = new(StringComparer.OrdinalIgnoreCase);
    private readonly DispatcherTimer _clockTimer = new();
    private readonly DispatcherTimer _externalWinTimer = new();

    public MainWindow(
        ShellViewModel shell,
        ISettingsService settings,
        ILocalizationService localization,
        IPersonalizationService personalization,
        INotificationService notifications,
        IFileSystemPlatform fileSystem)
    {
        _shell = shell;
        _settings = settings;
        _loc = localization;
        _personalization = personalization;
        _notifications = notifications;
        _fileSystem = fileSystem;

        InitializeComponent();
        Title = ProductInfo.FullVersionDisplay;
        ApplyWindowIconAndSize();

        _settings.PreferencesChanged += (_, _) => DispatcherQueue.TryEnqueue(ApplyAllPreferences);
        _loc.LanguageChanged += (_, _) => DispatcherQueue.TryEnqueue(ApplyAllPreferences);

        _shell.PropertyChanged += (_, args) =>
        {
            if (args.PropertyName == nameof(ShellViewModel.IsStartMenuOpen))
            {
                StartMenuOverlay.Visibility = _shell.IsStartMenuOpen ? Visibility.Visible : Visibility.Collapsed;
                if (_shell.IsStartMenuOpen) StartMenuOverlay.RefreshBindings();
            }
            else if (args.PropertyName == nameof(ShellViewModel.IsNotificationCenterOpen))
            {
                NotificationOverlay.Visibility = _shell.IsNotificationCenterOpen ? Visibility.Visible : Visibility.Collapsed;
                if (_shell.IsNotificationCenterOpen) NotificationOverlay.Refresh();
            }
            else if (args.PropertyName == nameof(ShellViewModel.IsAltTabOpen))
            {
                AltTabOverlay.Visibility = _shell.IsAltTabOpen ? Visibility.Visible : Visibility.Collapsed;
                AltTabList.ItemsSource = _shell.OpenWindows.ToList();
            }
        };

        _shell.WindowOpened += (_, state) => SpawnWindowControl(state);
        _shell.WindowClosed += (_, windowId) => RemoveWindowControl(windowId);
        _shell.WindowsLayoutChanged += (_, _) => SyncAllWindowControls();

        StartMenuOverlay.ExitFullScreenRequested += (_, _) => SetFullScreen(false);
        StartMenuOverlay.RestartAppRequested += (_, _) => RestartWindows9();
        StartMenuOverlay.ExitAppRequested += (_, _) => Close();
        NotificationOverlay.FullScreenToggleRequested += (_, _) => SetFullScreen(!_shell.IsFullScreen);

        _clockTimer.Interval = TimeSpan.FromSeconds(1);
        _clockTimer.Tick += (_, _) => ShellTaskbar.UpdateClock();
        _clockTimer.Start();

        _externalWinTimer.Interval = TimeSpan.FromSeconds(5);
        _externalWinTimer.Tick += (_, _) => _shell.RefreshExternalWindows(App.MainWindowHandle);
        _externalWinTimer.Start();

        Closed += (_, _) =>
        {
            _clockTimer.Stop();
            _externalWinTimer.Stop();
        };

        ApplyAllPreferences();
        _ = InitializeDesktopAsync();
    }

    private async Task InitializeDesktopAsync()
    {
        await _shell.InitializeShellAsync();
        RebuildDesktopIcons();
        ShellTaskbar.RebuildTaskbarButtons();
        _notifications.Publish(
            ProductInfo.ProductName,
            $"Ready — Version {ProductInfo.VersionString} Build {ProductInfo.BuildNumber} ({ProductInfo.Architecture}).",
            NotificationSeverity.Info,
            "System");
    }

    private void ApplyWindowIconAndSize()
    {
        try
        {
            var iconPath = System.IO.Path.Combine(AppContext.BaseDirectory, "Assets", "windows9.ico");
            if (File.Exists(iconPath))
            {
                AppWindow.SetIcon(iconPath);
            }
            AppWindow.Resize(new Windows.Graphics.SizeInt32(1380, 860));
        }
        catch
        {
            // Non-fatal window setup fallback
        }
    }

    private void ApplyAllPreferences()
    {
        var prefs = _settings.Current;

        // 1. Theme (Dark / Light)
        RootShellGrid.RequestedTheme = prefs.Theme == ThemeMode.Dark ? ElementTheme.Dark : ElementTheme.Light;

        // 2. Language & FlowDirection (Persian RTL initial default <-> English LTR)
        RootShellGrid.FlowDirection = _loc.IsRightToLeft ? FlowDirection.RightToLeft : FlowDirection.LeftToRight;

        // 3. Wallpaper
        try
        {
            var wallpaperFullPath = _personalization.ResolveWallpaperFullPath(prefs.WallpaperPath);
            if (File.Exists(wallpaperFullPath))
            {
                WallpaperImage.Source = new BitmapImage(new Uri(wallpaperFullPath));
            }
        }
        catch
        {
        }

        // 4. Taskbar position (Top / Bottom), auto-hide & styling
        Grid.SetRow(ShellTaskbar, prefs.TaskbarPosition == TaskbarPosition.Top ? 0 : 2);
        StartMenuOverlay.VerticalAlignment = prefs.TaskbarPosition == TaskbarPosition.Top ? VerticalAlignment.Top : VerticalAlignment.Bottom;
        ShellTaskbar.ApplyPreferences();
        ShellTaskbar.Opacity = prefs.TaskbarAutoHide ? 0.18 : 1.0;
        ShellTaskbar.PointerEntered -= OnTaskbarAutoHideEnter;
        ShellTaskbar.PointerExited -= OnTaskbarAutoHideExit;
        if (prefs.TaskbarAutoHide)
        {
            ShellTaskbar.PointerEntered += OnTaskbarAutoHideEnter;
            ShellTaskbar.PointerExited += OnTaskbarAutoHideExit;
        }
        StartMenuOverlay.ApplyLocalization();
        NotificationOverlay.Refresh();

        // 5. Desktop context menu localization
        DesktopRefreshItem.Text = _loc.Get("Desktop.Refresh");
        DesktopAlignGridItem.Text = _loc.Get("Desktop.AlignToGrid");
        DesktopIconSizeSub.Text = _loc.Get("Desktop.IconSize");
        DesktopNewFolderItem.Text = _loc.Get("Desktop.NewFolder");
        DesktopNewFileItem.Text = _loc.Get("Desktop.NewTextFile");
        DesktopAddShortcutItem.Text = _loc.Get("Desktop.AddShortcut");
        DesktopPersonalizeItem.Text = _loc.Get("Desktop.Personalize");
        DesktopFullScreenItem.Text = _shell.IsFullScreen ? _loc.Get("Desktop.ExitFullScreen") : _loc.Get("Desktop.EnterFullScreen");

        RebuildDesktopIcons();
    }

    private void RebuildDesktopIcons()
    {
        DesktopIconsCanvas.Children.Clear();
        if (!_settings.Current.ShowDesktopIcons) return;

        foreach (var item in _shell.DesktopItems)
        {
            var iconCtrl = new DesktopIconControl(item, _settings.Current.DesktopIconSize, _settings.Current.DesktopSnapToGrid);
            iconCtrl.Selected += (_, selectedItem) =>
            {
                foreach (var child in DesktopIconsCanvas.Children.OfType<DesktopIconControl>())
                {
                    child.Item.IsSelected = child.Item.Id == selectedItem.Id;
                    child.UpdateSelectionVisual();
                }
            };
            iconCtrl.OpenRequested += async (_, target) => await _shell.OpenDesktopItemAsync(target);
            iconCtrl.PositionChanged += async (_, _) => await _shell.SaveDesktopLayoutAsync();
            iconCtrl.RenameRequested += async (_, target) => await RenameDesktopItemAsync(target);
            iconCtrl.OpenLocationRequested += async (_, target) =>
            {
                if (!string.IsNullOrWhiteSpace(target.TargetPath))
                {
                    await _fileSystem.OpenContainingFolderAsync(target.TargetPath);
                }
            };
            iconCtrl.PropertiesRequested += async (_, target) =>
            {
                if (string.IsNullOrWhiteSpace(target.TargetPath)) return;
                var props = await _fileSystem.GetPropertiesAsync(target.TargetPath);
                if (props is not null)
                {
                    await WindowDialogHelper.ShowInfoAsync(
                        RootShellGrid.XamlRoot,
                        props.Name,
                        $"Path: {props.FullPath}\nType: {props.TypeDescription}\nSize: {FormatHelper.FormatBytes(props.SizeBytes)}\nModified: {props.LastModifiedUtc.ToLocalTime():yyyy-MM-dd HH:mm}");
                }
            };
            iconCtrl.DeleteRequested += async (_, target) => await DeleteDesktopItemAsync(target);
            DesktopIconsCanvas.Children.Add(iconCtrl);
        }
    }

    private async Task RenameDesktopItemAsync(DesktopItem item)
    {
        var nextName = await WindowDialogHelper.PromptTextAsync(RootShellGrid.XamlRoot, "Rename", "New name:", item.Name);
        if (string.IsNullOrWhiteSpace(nextName)) return;

        if (item.Kind is DesktopItemKind.File or DesktopItemKind.Folder && !string.IsNullOrWhiteSpace(item.TargetPath))
        {
            var res = await _fileSystem.RenameAsync(item.TargetPath, nextName);
            if (res.Success && !string.IsNullOrEmpty(res.ResultingPath))
            {
                item.TargetPath = res.ResultingPath;
                item.Name = nextName.Trim();
            }
        }
        else
        {
            item.Name = nextName.Trim();
        }

        await _shell.SaveDesktopLayoutAsync();
        RebuildDesktopIcons();
    }

    private async Task DeleteDesktopItemAsync(DesktopItem item)
    {
        var isRealFileOrFolder = item.Kind is DesktopItemKind.File or DesktopItemKind.Folder && !string.IsNullOrWhiteSpace(item.TargetPath);
        var prompt = isRealFileOrFolder
            ? $"Move '{item.Name}' ({item.TargetPath}) to the Windows Recycle Bin?"
            : $"Remove '{item.Name}' shortcut from the Windows 9 desktop?";

        var ok = await WindowDialogHelper.ConfirmAsync(RootShellGrid.XamlRoot, "Confirm Delete", prompt, "Confirm", "Cancel");
        if (!ok) return;

        if (isRealFileOrFolder)
        {
            var res = await _fileSystem.DeleteToRecycleBinAsync(item.TargetPath);
            if (!res.Success)
            {
                await WindowDialogHelper.ShowInfoAsync(RootShellGrid.XamlRoot, "Delete Failed", res.Message);
                return;
            }
        }

        await _shell.RemoveDesktopItemAsync(item);
        RebuildDesktopIcons();
    }

    private void SpawnWindowControl(ManagedWindowState state)
    {
        UIElement appView = state.AppKey switch
        {
            nameof(BuiltInAppId.FileExplorer) => new FileExplorerView(state.InitialParameter),
            nameof(BuiltInAppId.PerformanceCenter) => new PerformanceCenterView(),
            nameof(BuiltInAppId.Settings) => new SettingsView(),
            nameof(BuiltInAppId.Calculator) => new CalculatorAppView(),
            nameof(BuiltInAppId.Notepad) => new NotepadAppView(state.InitialParameter),
            nameof(BuiltInAppId.Paint) => new PaintAppView(),
            nameof(BuiltInAppId.Calendar) => new CalendarAppView(),
            nameof(BuiltInAppId.Clock) => new ClockAppView(),
            nameof(BuiltInAppId.ScreenshotTool) => new ScreenshotAppView(),
            nameof(BuiltInAppId.SystemInfo) => new SystemInfoAppView(),
            _ => new SystemInfoAppView()
        };

        var control = new ManagedWindowControl(state, appView);
        control.FocusRequested += (_, id) => _shell.FocusWindow(id);
        control.MinimizeRequested += (_, id) => _shell.MinimizeWindow(id);
        control.MaximizeToggleRequested += (_, id) => _shell.ToggleMaximizeWindow(id, WorkspaceArea.ActualWidth, WorkspaceArea.ActualHeight);
        control.CloseRequested += (_, id) => _shell.CloseWindow(id);
        control.SnapRequested += (_, req) => _shell.ApplySnapLayout(req.WindowId, req.Layout, WorkspaceArea.ActualWidth, WorkspaceArea.ActualHeight);

        _windowControls[state.WindowId] = control;
        WindowsCanvas.Children.Add(control);
        SyncAllWindowControls();
    }

    private void RemoveWindowControl(string windowId)
    {
        if (_windowControls.TryGetValue(windowId, out var ctrl))
        {
            WindowsCanvas.Children.Remove(ctrl);
            _windowControls.Remove(windowId);
        }
        SyncAllWindowControls();
    }

    private void SyncAllWindowControls()
    {
        foreach (var ctrl in _windowControls.Values)
        {
            ctrl.SyncVisualState();
        }
        ShellTaskbar.RebuildTaskbarButtons();
    }

    public void SetFullScreen(bool enable)
    {
        _shell.IsFullScreen = enable;
        AppWindow.SetPresenter(enable ? AppWindowPresenterKind.FullScreen : AppWindowPresenterKind.Overlapped);
        ExitFullScreenBanner.Visibility = enable ? Visibility.Visible : Visibility.Collapsed;
        DesktopFullScreenItem.Text = enable ? _loc.Get("Desktop.ExitFullScreen") : _loc.Get("Desktop.EnterFullScreen");
    }

    private void RestartWindows9()
    {
        try
        {
            var exePath = Environment.ProcessPath;
            if (!string.IsNullOrWhiteSpace(exePath) && File.Exists(exePath))
            {
                Process.Start(new ProcessStartInfo { FileName = exePath, UseShellExecute = false });
            }
        }
        finally
        {
            Close();
        }
    }

    private void OnRootPreviewKeyDown(object sender, KeyRoutedEventArgs e)
    {
        var ctrlDown = InputKeyboardSource.GetKeyStateForCurrentThread(VirtualKey.Control).HasFlag(CoreVirtualKeyStates.Down);
        var altDown = InputKeyboardSource.GetKeyStateForCurrentThread(VirtualKey.Menu).HasFlag(CoreVirtualKeyStates.Down);

        if (e.Key == VirtualKey.Escape)
        {
            if (_shell.IsStartMenuOpen) { _shell.IsStartMenuOpen = false; e.Handled = true; }
            else if (_shell.IsNotificationCenterOpen) { _shell.IsNotificationCenterOpen = false; e.Handled = true; }
            else if (_shell.IsAltTabOpen) { _shell.IsAltTabOpen = false; e.Handled = true; }
            else if (_shell.IsFullScreen) { SetFullScreen(false); e.Handled = true; }
            return;
        }

        if (e.Key == VirtualKey.F11)
        {
            SetFullScreen(!_shell.IsFullScreen);
            e.Handled = true;
            return;
        }

        if (altDown && e.Key == VirtualKey.Tab)
        {
            _shell.IsAltTabOpen = !_shell.IsAltTabOpen;
            if (!_shell.IsAltTabOpen) _shell.CycleNextWindow();
            e.Handled = true;
            return;
        }

        if ((altDown && e.Key == VirtualKey.F4) || (ctrlDown && e.Key == VirtualKey.W))
        {
            if (_shell.ActiveWindow is not null)
            {
                _shell.CloseActiveWindow();
                e.Handled = true;
            }
            return;
        }

        // In-app equivalents for Win+E / Win+I / Win+D (avoiding global OS hook interception)
        if (ctrlDown && e.Key == VirtualKey.E)
        {
            _shell.OpenBuiltInWindow(nameof(BuiltInAppId.FileExplorer));
            e.Handled = true;
        }
        else if (ctrlDown && e.Key == VirtualKey.I)
        {
            _shell.OpenBuiltInWindow(nameof(BuiltInAppId.Settings));
            e.Handled = true;
        }
        else if (ctrlDown && e.Key == VirtualKey.D)
        {
            _shell.MinimizeAllWindows();
            e.Handled = true;
        }
    }

    private void OnDesktopBackgroundPressed(object sender, PointerRoutedEventArgs e)
    {
        _shell.IsStartMenuOpen = false;
        _shell.IsNotificationCenterOpen = false;
        _shell.IsAltTabOpen = false;
        foreach (var child in DesktopIconsCanvas.Children.OfType<DesktopIconControl>())
        {
            child.Item.IsSelected = false;
            child.UpdateSelectionVisual();
        }
    }

    private void OnAltTabItemClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is ManagedWindowState win)
        {
            _shell.FocusWindow(win.WindowId);
            _shell.IsAltTabOpen = false;
        }
    }

    private async void OnDesktopRefreshClick(object sender, RoutedEventArgs e)
    {
        await _shell.LoadDesktopItemsAsync();
        RebuildDesktopIcons();
    }

    private async void OnAlignToGridClick(object sender, RoutedEventArgs e)
    {
        await _shell.AlignDesktopIconsToGridAsync();
        RebuildDesktopIcons();
    }

    private async void OnIconSizeClick(object sender, RoutedEventArgs e)
    {
        if (sender is MenuFlyoutItem item && Enum.TryParse<DesktopIconSize>(item.Tag as string, out var size))
        {
            _settings.Current.DesktopIconSize = size;
            await _settings.SavePreferencesAsync(_settings.Current);
        }
    }

    private async void OnDesktopNewFolderClick(object sender, RoutedEventArgs e)
    {
        var name = await WindowDialogHelper.PromptTextAsync(RootShellGrid.XamlRoot, "New Desktop Folder", "Folder name:", "New Folder");
        if (string.IsNullOrWhiteSpace(name)) return;

        var desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        var res = await _fileSystem.CreateDirectoryAsync(desktopDir, name);
        if (res.Success && !string.IsNullOrEmpty(res.ResultingPath))
        {
            await _shell.AddDesktopShortcutForPathAsync(res.ResultingPath, name);
            RebuildDesktopIcons();
        }
    }

    private async void OnDesktopNewFileClick(object sender, RoutedEventArgs e)
    {
        var name = await WindowDialogHelper.PromptTextAsync(RootShellGrid.XamlRoot, "New Desktop Text File", "File name:", "Notes.txt");
        if (string.IsNullOrWhiteSpace(name)) return;

        var desktopDir = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        var res = await _fileSystem.CreateTextFileAsync(desktopDir, name);
        if (res.Success && !string.IsNullOrEmpty(res.ResultingPath))
        {
            await _shell.AddDesktopShortcutForPathAsync(res.ResultingPath, System.IO.Path.GetFileNameWithoutExtension(name));
            RebuildDesktopIcons();
        }
    }

    private async void OnDesktopAddShortcutClick(object sender, RoutedEventArgs e)
    {
        var picked = await WindowDialogHelper.PickOpenFileAsync(".exe", ".lnk", "*");
        if (string.IsNullOrWhiteSpace(picked)) return;
        await _shell.AddDesktopShortcutForPathAsync(picked);
        RebuildDesktopIcons();
    }

    private void OnDesktopPersonalizeClick(object sender, RoutedEventArgs e) => _shell.OpenBuiltInWindow(nameof(BuiltInAppId.Settings));
    private void OnToggleFullScreenClick(object sender, RoutedEventArgs e) => SetFullScreen(!_shell.IsFullScreen);
    private void OnExitFullScreenClick(object sender, RoutedEventArgs e) => SetFullScreen(false);
    private void OnTaskbarAutoHideEnter(object sender, PointerRoutedEventArgs e) => ShellTaskbar.Opacity = 1.0;
    private void OnTaskbarAutoHideExit(object sender, PointerRoutedEventArgs e)
    {
        if (_settings.Current.TaskbarAutoHide && !_shell.IsStartMenuOpen)
        {
            ShellTaskbar.Opacity = 0.18;
        }
    }
}
