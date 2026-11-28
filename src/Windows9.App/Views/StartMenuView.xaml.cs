using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.App.Helpers;
using Windows9.App.ViewModels;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.Views;

public sealed partial class StartMenuView : UserControl
{
    private readonly ShellViewModel _shell;
    private readonly ISettingsService _settings;
    private readonly ILocalizationService _loc;
    private readonly IApplicationLauncherService _launcher;
    private readonly IFileManagerService _fileManager;
    private readonly IFileSystemPlatform _fileSystem;
    private string _activeRightTab = "all";

    public event EventHandler? ExitFullScreenRequested;
    public event EventHandler? RestartAppRequested;
    public event EventHandler? ExitAppRequested;

    public StartMenuView()
    {
        InitializeComponent();
        _shell = App.Services.GetRequiredService<ShellViewModel>();
        _settings = App.Services.GetRequiredService<ISettingsService>();
        _loc = App.Services.GetRequiredService<ILocalizationService>();
        _launcher = App.Services.GetRequiredService<IApplicationLauncherService>();
        _fileManager = App.Services.GetRequiredService<IFileManagerService>();
        _fileSystem = App.Services.GetRequiredService<IFileSystemPlatform>();

        ApplyLocalization();
        RefreshBindings();
    }

    public void ApplyLocalization()
    {
        SearchBox.PlaceholderText = _loc.Get("Start.SearchPlaceholder");
        AddAppLabel.Text = _loc.Get("Start.AddApp");
        LeftHeadingText.Text = string.IsNullOrWhiteSpace(SearchBox.Text) ? _loc.Get("Start.Pinned") : _loc.Get("Common.Search");
        LocalFilesHeading.Text = _loc.Get("Start.LocalFiles");
        BtnAllApps.Content = _loc.Get("Start.AllApps");
        BtnRecentApps.Content = _loc.Get("Start.Recent");
        BtnFrequentApps.Content = _loc.Get("Start.Frequent");
        PowerExitFullScreenItem.Text = _loc.Get("Start.Power.ExitFullScreen");
        PowerRestartWin9Item.Text = _loc.Get("Start.Power.RestartApp");
        PowerExitWin9Item.Text = _loc.Get("Start.Power.ExitApp");
        PowerHostWindowsItem.Text = _loc.Get("Start.Power.WindowsSettings");
        UserNameText.Text = _settings.Current.AccountDisplayName;
        AvatarText.Text = _settings.Current.AvatarInitials;
        ProductBadgeText.Text = ProductInfo.FullVersionDisplay;
    }

    public void RefreshBindings()
    {
        ApplyLocalization();
        if (string.IsNullOrWhiteSpace(SearchBox.Text))
        {
            PinnedOrSearchGrid.ItemsSource = _shell.PinnedStartApps;
            FileSearchSection.Visibility = Visibility.Collapsed;
        }
        else
        {
            PinnedOrSearchGrid.ItemsSource = _shell.SearchResultApps;
            FileSearchList.ItemsSource = _shell.SearchResultFiles;
            FileSearchSection.Visibility = _shell.SearchResultFiles.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
        }

        RightAppsList.ItemsSource = _activeRightTab switch
        {
            "recent" => _shell.RecentApps,
            "frequent" => _shell.FrequentApps,
            _ => _shell.AllApplications
        };
    }

    private async void OnSearchTextChanged(object sender, TextChangedEventArgs e)
    {
        var query = SearchBox.Text;
        if (string.IsNullOrWhiteSpace(query))
        {
            LeftHeadingText.Text = _loc.Get("Start.Pinned");
            PinnedOrSearchGrid.ItemsSource = _shell.PinnedStartApps;
            FileSearchSection.Visibility = Visibility.Collapsed;
            return;
        }

        LeftHeadingText.Text = _loc.Get("Common.Search");
        await _shell.ExecuteStartSearchAsync(query);
        PinnedOrSearchGrid.ItemsSource = _shell.SearchResultApps;
        FileSearchList.ItemsSource = _shell.SearchResultFiles;
        FileSearchSection.Visibility = _shell.SearchResultFiles.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
    }

    private async void OnAppItemClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is ApplicationEntry app)
        {
            await _shell.LaunchApplicationAsync(app);
            RefreshBindings();
        }
    }

    private async void OnLocalFileClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is FileSystemItem file)
        {
            _shell.IsStartMenuOpen = false;
            if (file.IsDirectory)
            {
                _shell.OpenBuiltInWindow(nameof(BuiltInAppId.FileExplorer), file.FullPath);
            }
            else
            {
                await _fileManager.OpenFileAsync(file.FullPath);
            }
        }
    }

    private async void OnAppContextActionClick(object sender, RoutedEventArgs e)
    {
        if (sender is not MenuFlyoutItem menuItem || menuItem.DataContext is not ApplicationEntry app)
        {
            return;
        }

        switch (menuItem.Tag as string)
        {
            case "launch":
                await _shell.LaunchApplicationAsync(app);
                break;
            case "pinStart":
                await _launcher.SetPinnedStartAsync(app.Id, !app.IsPinnedStart);
                await _shell.RefreshApplicationsAsync();
                break;
            case "pinTaskbar":
                await _launcher.SetPinnedTaskbarAsync(app.Id, !app.IsPinnedTaskbar);
                await _shell.RefreshApplicationsAsync();
                break;
            case "moveUp":
                var pinnedIds = _shell.PinnedStartApps.Select(a => a.Id).ToList();
                var idx = pinnedIds.IndexOf(app.Id);
                if (idx > 0)
                {
                    pinnedIds.RemoveAt(idx);
                    pinnedIds.Insert(idx - 1, app.Id);
                    await _launcher.ReorderPinnedStartAsync(pinnedIds);
                    await _shell.RefreshApplicationsAsync();
                }
                break;
            case "openLocation":
                if (!string.IsNullOrWhiteSpace(app.ExecutablePath))
                {
                    await _fileManager.OpenContainingFolderAsync(app.ExecutablePath);
                }
                break;
            case "remove":
                await _launcher.RemoveCustomShortcutAsync(app.Id);
                await _shell.RefreshApplicationsAsync();
                break;
        }

        RefreshBindings();
    }

    private async void OnAddExecutableClick(object sender, RoutedEventArgs e)
    {
        var path = await WindowDialogHelper.PickOpenFileAsync(".exe", ".lnk");
        if (string.IsNullOrWhiteSpace(path)) return;

        var added = await _launcher.AddExecutableShortcutAsync(path);
        if (added is not null)
        {
            await _shell.RefreshApplicationsAsync();
            RefreshBindings();
        }
    }

    private async void OnRefreshAppsClick(object sender, RoutedEventArgs e)
    {
        await _shell.RefreshApplicationsAsync(forceRefresh: true);
        RefreshBindings();
    }

    private void OnShowAllAppsTab(object sender, RoutedEventArgs e) { _activeRightTab = "all"; RefreshBindings(); }
    private void OnShowRecentTab(object sender, RoutedEventArgs e) { _activeRightTab = "recent"; RefreshBindings(); }
    private void OnShowFrequentTab(object sender, RoutedEventArgs e) { _activeRightTab = "frequent"; RefreshBindings(); }

    private void OnOpenFileExplorerClick(object sender, RoutedEventArgs e) => _shell.OpenBuiltInWindow(nameof(BuiltInAppId.FileExplorer));
    private void OnOpenPerformanceClick(object sender, RoutedEventArgs e) => _shell.OpenBuiltInWindow(nameof(BuiltInAppId.PerformanceCenter));
    private void OnOpenSettingsClick(object sender, RoutedEventArgs e) => _shell.OpenBuiltInWindow(nameof(BuiltInAppId.Settings));

    private void OnPowerExitFullScreenClick(object sender, RoutedEventArgs e) => ExitFullScreenRequested?.Invoke(this, EventArgs.Empty);
    private void OnPowerRestartWin9Click(object sender, RoutedEventArgs e) => RestartAppRequested?.Invoke(this, EventArgs.Empty);
    private void OnPowerExitWin9Click(object sender, RoutedEventArgs e) => ExitAppRequested?.Invoke(this, EventArgs.Empty);
    private async void OnPowerHostSettingsClick(object sender, RoutedEventArgs e)
    {
        await _fileSystem.LaunchSettingsUriAsync("ms-settings:powersleep");
    }
}
