using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.App.ViewModels;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views;

public sealed partial class TaskbarView : UserControl
{
    private readonly ShellViewModel _shell;
    private readonly ISettingsService _settings;
    private readonly ILocalizationService _loc;
    private readonly INotificationService _notifications;

    public TaskbarView()
    {
        InitializeComponent();
        _shell = App.Services.GetRequiredService<ShellViewModel>();
        _settings = App.Services.GetRequiredService<ISettingsService>();
        _loc = App.Services.GetRequiredService<ILocalizationService>();
        _notifications = App.Services.GetRequiredService<INotificationService>();

        _shell.WindowsLayoutChanged += (_, _) => RebuildTaskbarButtons();
        _notifications.NotificationsChanged += (_, _) => UpdateNotificationBadge();

        ApplyPreferences();
        RebuildTaskbarButtons();
        UpdateClock();
        UpdateNotificationBadge();
    }

    public void ApplyPreferences()
    {
        var p = _settings.Current;
        TaskbarSurface.Height = p.TaskbarSize switch
        {
            TaskbarSizeMode.Compact => 40,
            TaskbarSizeMode.Large => 56,
            _ => 48
        };
        TaskbarSurface.Opacity = p.TaskbarTransparency;
        TaskbarCenterScroll.HorizontalAlignment = p.TaskbarAlignment == TaskbarAlignment.Center
            ? HorizontalAlignment.Center
            : HorizontalAlignment.Left;

        StartButtonText.Text = _loc.Get("Taskbar.Start");
        ExternalHeaderText.Text = _loc.Get("Taskbar.ExternalWindows");
    }

    public void UpdateClock()
    {
        var now = DateTime.Now;
        ClockTimeText.Text = now.ToString("HH:mm");
        ClockDateText.Text = _loc.CurrentLanguage == LanguageCode.Persian
            ? FormatHelper.FormatPersianDate(now)
            : now.ToString("yyyy-MM-dd");
        CalendarFlyoutTitle.Text = _loc.CurrentLanguage == LanguageCode.Persian
            ? $"{FormatHelper.FormatPersianDate(now)} — {now:HH:mm:ss}"
            : now.ToString("dddd, MMM dd yyyy — HH:mm:ss");
    }

    public void UpdateNotificationBadge()
    {
        var count = _notifications.UnreadCount;
        UnreadBadgeText.Text = count > 0 ? count.ToString() : string.Empty;
        UnreadBadgeText.Visibility = count > 0 ? Visibility.Visible : Visibility.Collapsed;
    }

    public void RebuildTaskbarButtons()
    {
        PinnedAppsPanel.Children.Clear();
        foreach (var app in _shell.PinnedTaskbarApps)
        {
            var btn = new Button
            {
                Padding = new Thickness(9, 5, 9, 5),
                Background = new Microsoft.UI.Xaml.Media.SolidColorBrush(Microsoft.UI.Colors.Transparent),
                BorderThickness = new Thickness(0),
                Content = new FontIcon
                {
                    FontFamily = new Microsoft.UI.Xaml.Media.FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets"),
                    Glyph = app.IconGlyph,
                    FontSize = 16
                }
            };
            ToolTipService.SetToolTip(btn, app.DisplayName);
            btn.Click += async (_, _) => await _shell.LaunchApplicationAsync(app);
            PinnedAppsPanel.Children.Add(btn);
        }

        RunningWindowsPanel.Children.Clear();
        foreach (var win in _shell.OpenWindows)
        {
            var stack = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 6 };
            stack.Children.Add(new FontIcon
            {
                FontFamily = new Microsoft.UI.Xaml.Media.FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets"),
                Glyph = win.IconGlyph,
                FontSize = 14
            });
            stack.Children.Add(new TextBlock
            {
                Text = win.Title,
                FontSize = 12,
                MaxWidth = 130,
                TextTrimming = TextTrimming.CharacterEllipsis
            });

            var btn = new Button
            {
                Content = stack,
                Padding = new Thickness(10, 5, 10, 5),
                BorderThickness = win.IsActive ? new Thickness(0, 0, 0, 2) : new Thickness(0),
                Opacity = win.State == WindowStateMode.Minimized ? 0.65 : 1.0
            };

            var capturedId = win.WindowId;
            btn.Click += (_, _) =>
            {
                if (win.IsActive && win.State != WindowStateMode.Minimized)
                {
                    _shell.MinimizeWindow(capturedId);
                }
                else
                {
                    _shell.FocusWindow(capturedId);
                }
            };
            RunningWindowsPanel.Children.Add(btn);
        }

        ExternalCountText.Text = _shell.ExternalWindows.Count.ToString();
        ExternalWindowsList.ItemsSource = _shell.ExternalWindows;
    }

    private void OnStartClick(object sender, RoutedEventArgs e) => _shell.IsStartMenuOpen = !_shell.IsStartMenuOpen;
    private void OnSearchClick(object sender, RoutedEventArgs e) => _shell.IsStartMenuOpen = true;
    private void OnQuickSettingsClick(object sender, RoutedEventArgs e) => _shell.IsNotificationCenterOpen = !_shell.IsNotificationCenterOpen;
    private void OnShowDesktopClick(object sender, RoutedEventArgs e) => _shell.MinimizeAllWindows();

    private void OnRefreshExternalClick(object sender, RoutedEventArgs e)
    {
        _shell.RefreshExternalWindows(App.MainWindowHandle);
        ExternalCountText.Text = _shell.ExternalWindows.Count.ToString();
        ExternalWindowsList.ItemsSource = _shell.ExternalWindows;
    }

    private void OnExternalWindowClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is ExternalWindowInfo info)
        {
            _shell.ActivateExternalWindow(info);
        }
    }
}
