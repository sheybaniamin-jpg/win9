using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.App.Helpers;
using Windows9.App.ViewModels;
using Windows9.Core.Constants;
using Windows9.Core.Models;

namespace Windows9.App.Views;

public sealed partial class SettingsView : UserControl
{
    public SettingsViewModel ViewModel { get; }
    private bool _suppressEvents;

    public SettingsView()
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<SettingsViewModel>();
        InstalledAppsList.ItemsSource = ViewModel.InstalledApps;
        UpdateHistoryList.ItemsSource = ViewModel.UpdateHistory;

        Loaded += async (_, _) =>
        {
            await ViewModel.LoadAsync();
            SyncControlsFromPreferences();
        };
    }

    private void SyncControlsFromPreferences()
    {
        _suppressEvents = true;
        try
        {
            var p = ViewModel.Preferences;
            AboutVersionText.Text = ProductInfo.FullVersionDisplay;
            UpdateCurrentVersionText.Text = $"Installed: {ProductInfo.FullVersionDisplay}";

            TaskbarPosCombo.SelectedIndex = p.TaskbarPosition == TaskbarPosition.Top ? 1 : 0;
            TaskbarSizeCombo.SelectedIndex = p.TaskbarSize switch
            {
                TaskbarSizeMode.Compact => 0,
                TaskbarSizeMode.Large => 2,
                _ => 1
            };
            TaskbarAlignCombo.SelectedIndex = p.TaskbarAlignment == TaskbarAlignment.Center ? 1 : 0;
            TaskbarOpacitySlider.Value = p.TaskbarTransparency;
            TaskbarAutoHideSwitch.IsOn = p.TaskbarAutoHide;

            AccountNameBox.Text = p.AccountDisplayName;
            AvatarInitialsBox.Text = p.AvatarInitials;

            RecentFilesToggle.IsOn = p.SaveRecentFilesHistory;
            AppHistoryToggle.IsOn = p.SaveAppLaunchHistory;
            DiagLogToggle.IsOn = p.AllowLocalDiagnosticsLog;

            UpdateFeedUrlBox.Text = p.UpdateFeedUrl;
            UpdateChannelCombo.SelectedIndex = p.UpdateChannel == ReleaseChannel.Beta ? 1 : 0;
            UpdateStatusMessageText.Text = string.IsNullOrWhiteSpace(p.UpdateFeedUrl)
                ? "Update server has not yet been connected. Configure an HTTPS manifest URL or install a local package (.zip)."
                : $"Configured feed: {p.UpdateFeedUrl}";
        }
        finally
        {
            _suppressEvents = false;
        }
    }

    private void OnCategoryClick(object sender, RoutedEventArgs e)
    {
        if (sender is not Button btn) return;
        var tag = btn.Tag as string;

        SystemPanel.Visibility = tag == "system" ? Visibility.Visible : Visibility.Collapsed;
        PersonalizationPanel.Visibility = tag == "personalization" ? Visibility.Visible : Visibility.Collapsed;
        AppsPanel.Visibility = tag == "apps" ? Visibility.Visible : Visibility.Collapsed;
        AccountsPanel.Visibility = tag == "accounts" ? Visibility.Visible : Visibility.Collapsed;
        TimeLangPanel.Visibility = tag == "timelang" ? Visibility.Visible : Visibility.Collapsed;
        PrivacyPanel.Visibility = tag == "privacy" ? Visibility.Visible : Visibility.Collapsed;
        UpdatesPanel.Visibility = tag == "updates" ? Visibility.Visible : Visibility.Collapsed;
    }

    private async void OnOpenHostSettingsClick(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string uri)
        {
            await ViewModel.OpenHostWindowsSettingsAsync(uri);
        }
    }

    private async void OnBackupDbClick(object sender, RoutedEventArgs e)
    {
        var path = await WindowDialogHelper.PickSaveFileAsync($"windows9-backup-{DateTime.Now:yyyyMMdd}", "SQLite Database", ".db");
        if (string.IsNullOrWhiteSpace(path)) return;
        var saved = await ViewModel.BackupDatabaseAsync(path);
        DbStatusText.Text = $"Backup saved to: {saved}";
    }

    private async void OnRestoreDbClick(object sender, RoutedEventArgs e)
    {
        var path = await WindowDialogHelper.PickOpenFileAsync(".db");
        if (string.IsNullOrWhiteSpace(path)) return;
        var ok = await WindowDialogHelper.ConfirmAsync(XamlRoot, "Restore Database", "Restore all Windows 9 preferences, icons, and calendar data from this backup?", "Restore", "Cancel");
        if (!ok) return;

        try
        {
            await ViewModel.RestoreDatabaseAsync(path);
            DbStatusText.Text = "Database restored cleanly. Restart Windows 9 if needed to reload all views.";
        }
        catch (Exception ex)
        {
            DbStatusText.Text = $"Restore failed: {ex.Message}";
        }
    }

    private async void OnSelectDarkTheme(object sender, RoutedEventArgs e) => await ViewModel.ApplyThemeAsync(ThemeMode.Dark);
    private async void OnSelectLightTheme(object sender, RoutedEventArgs e) => await ViewModel.ApplyThemeAsync(ThemeMode.Light);

    private async void OnBuiltInWallpaperClick(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string name)
        {
            await ViewModel.ApplyWallpaperAsync(name);
        }
    }

    private async void OnBrowseWallpaperClick(object sender, RoutedEventArgs e)
    {
        var img = await WindowDialogHelper.PickOpenFileAsync(".png", ".jpg", ".jpeg", ".bmp", ".webp");
        if (!string.IsNullOrWhiteSpace(img))
        {
            await ViewModel.ApplyWallpaperAsync(img);
        }
    }

    private async void OnTaskbarSettingChanged(object sender, SelectionChangedEventArgs e)
    {
        if (_suppressEvents) return;
        var p = ViewModel.Preferences;
        p.TaskbarPosition = TaskbarPosCombo.SelectedIndex == 1 ? TaskbarPosition.Top : TaskbarPosition.Bottom;
        p.TaskbarSize = TaskbarSizeCombo.SelectedIndex switch
        {
            0 => TaskbarSizeMode.Compact,
            2 => TaskbarSizeMode.Large,
            _ => TaskbarSizeMode.Standard
        };
        p.TaskbarAlignment = TaskbarAlignCombo.SelectedIndex == 1 ? TaskbarAlignment.Center : TaskbarAlignment.Start;
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnTaskbarOpacityChanged(object sender, Microsoft.UI.Xaml.Controls.Primitives.RangeBaseValueChangedEventArgs e)
    {
        if (_suppressEvents) return;
        ViewModel.Preferences.TaskbarTransparency = e.NewValue;
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnTaskbarAutoHideToggled(object sender, RoutedEventArgs e)
    {
        if (_suppressEvents) return;
        ViewModel.Preferences.TaskbarAutoHide = TaskbarAutoHideSwitch.IsOn;
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnSaveAccountClick(object sender, RoutedEventArgs e)
    {
        ViewModel.Preferences.AccountDisplayName = string.IsNullOrWhiteSpace(AccountNameBox.Text) ? Environment.UserName : AccountNameBox.Text.Trim();
        ViewModel.Preferences.AvatarInitials = string.IsNullOrWhiteSpace(AvatarInitialsBox.Text) ? "W9" : AvatarInitialsBox.Text.Trim().ToUpperInvariant();
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnSelectPersianClick(object sender, RoutedEventArgs e) => await ViewModel.ApplyLanguageAsync(LanguageCode.Persian);
    private async void OnSelectEnglishClick(object sender, RoutedEventArgs e) => await ViewModel.ApplyLanguageAsync(LanguageCode.English);

    private async void OnPrivacyToggleChanged(object sender, RoutedEventArgs e)
    {
        if (_suppressEvents) return;
        ViewModel.Preferences.SaveRecentFilesHistory = RecentFilesToggle.IsOn;
        ViewModel.Preferences.SaveAppLaunchHistory = AppHistoryToggle.IsOn;
        ViewModel.Preferences.AllowLocalDiagnosticsLog = DiagLogToggle.IsOn;
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnSaveUpdateConfigClick(object sender, RoutedEventArgs e)
    {
        ViewModel.Preferences.UpdateFeedUrl = UpdateFeedUrlBox.Text.Trim();
        ViewModel.Preferences.UpdateChannel = UpdateChannelCombo.SelectedIndex == 1 ? ReleaseChannel.Beta : ReleaseChannel.Stable;
        await ViewModel.SavePreferencesAsync();
        UpdateStatusMessageText.Text = string.IsNullOrWhiteSpace(ViewModel.Preferences.UpdateFeedUrl)
            ? "Feed URL cleared. Update server is not connected."
            : $"Saved HTTPS update feed: {ViewModel.Preferences.UpdateFeedUrl}";
    }

    private async void OnCheckUpdatesClick(object sender, RoutedEventArgs e)
    {
        await OnSaveUpdateConfigInternalAsync();
        await ViewModel.CheckForUpdatesAsync();
        UpdateStatusMessageText.Text = ViewModel.UpdateStatusText;
        BtnDownloadUpdate.IsEnabled = ViewModel.LastUpdateCheck?.Status == UpdateCheckStatus.UpdateAvailable;
    }

    private async Task OnSaveUpdateConfigInternalAsync()
    {
        ViewModel.Preferences.UpdateFeedUrl = UpdateFeedUrlBox.Text.Trim();
        ViewModel.Preferences.UpdateChannel = UpdateChannelCombo.SelectedIndex == 1 ? ReleaseChannel.Beta : ReleaseChannel.Stable;
        await ViewModel.SavePreferencesAsync();
    }

    private async void OnDownloadUpdateClick(object sender, RoutedEventArgs e)
    {
        await ViewModel.DownloadAvailableUpdateAsync();
        UpdateProgressBar.Value = ViewModel.DownloadProgress;
        UpdateStatusMessageText.Text = ViewModel.UpdateStatusText;
        BtnApplyAndRestart.Visibility = !string.IsNullOrEmpty(ViewModel.VerifiedDownloadedPackagePath)
            ? Visibility.Visible
            : Visibility.Collapsed;
    }

    private async void OnInstallLocalZipClick(object sender, RoutedEventArgs e)
    {
        var zip = await WindowDialogHelper.PickOpenFileAsync(".zip");
        if (string.IsNullOrWhiteSpace(zip)) return;

        var expectedHash = await WindowDialogHelper.PromptTextAsync(
            XamlRoot,
            "Optional SHA-256 Checksum",
            "Paste 64-char SHA-256 checksum to verify (leave empty to skip for offline dev testing):",
            string.Empty,
            "Verify",
            "Cancel");

        if (expectedHash is null) return;
        var (ok, msg) = await ViewModel.VerifyLocalPackageAsync(zip, expectedHash);
        UpdateStatusMessageText.Text = msg;
        BtnApplyAndRestart.Visibility = ok ? Visibility.Visible : Visibility.Collapsed;
    }

    private async void OnLaunchUpdaterClick(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrEmpty(ViewModel.VerifiedDownloadedPackagePath)) return;
        var ok = await WindowDialogHelper.ConfirmAsync(
            XamlRoot,
            "Apply Update",
            "Windows 9 will launch Windows9.Updater.exe and close to apply the update while keeping your SQLite user data intact. Continue?",
            "Install & Restart",
            "Cancel");
        if (!ok) return;

        var ver = ViewModel.LastUpdateCheck?.Manifest?.Version ?? ProductInfo.VersionString;
        var build = ViewModel.LastUpdateCheck?.Manifest?.Build ?? ProductInfo.BuildNumber;
        var res = await ViewModel.LaunchUpdaterAsync(ViewModel.VerifiedDownloadedPackagePath, ver, build);
        UpdateStatusMessageText.Text = res.Message;
        if (res.Success)
        {
            Application.Current.Exit();
        }
    }
}
