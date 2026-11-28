using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.Views;

public sealed partial class NotificationCenterView : UserControl
{
    private readonly ISettingsService _settings;
    private readonly IPersonalizationService _personalization;
    private readonly ILocalizationService _loc;
    private readonly INotificationService _notifications;

    public event EventHandler? FullScreenToggleRequested;

    public NotificationCenterView()
    {
        InitializeComponent();
        _settings = App.Services.GetRequiredService<ISettingsService>();
        _personalization = App.Services.GetRequiredService<IPersonalizationService>();
        _loc = App.Services.GetRequiredService<ILocalizationService>();
        _notifications = App.Services.GetRequiredService<INotificationService>();

        _notifications.NotificationsChanged += (_, _) => Refresh();
        Refresh();
    }

    public void Refresh()
    {
        QuickSettingsHeading.Text = _loc.Get("Taskbar.QuickSettings");
        NotificationsHeading.Text = _loc.Get("Taskbar.Notifications");
        BtnClearAll.Content = _loc.Get("Notifications.ClearAll");
        ThemeLabel.Text = _settings.Current.Theme == ThemeMode.Dark ? "Dark" : "Light";
        LangLabel.Text = _loc.CurrentLanguage == LanguageCode.Persian ? "فارسی (RTL)" : "English (LTR)";
        FullScreenLabel.Text = _loc.Get("QuickSettings.FullScreen");
        DndLabel.Text = _settings.Current.DoNotDisturb
            ? $"{_loc.Get("QuickSettings.DoNotDisturb")}: ON"
            : _loc.Get("QuickSettings.DoNotDisturb");

        NotificationsList.ItemsSource = _notifications.Notifications;
    }

    private async void OnToggleThemeClick(object sender, RoutedEventArgs e)
    {
        var next = _settings.Current.Theme == ThemeMode.Dark ? ThemeMode.Light : ThemeMode.Dark;
        await _personalization.ApplyThemeAsync(next);
        Refresh();
    }

    private async void OnToggleLanguageClick(object sender, RoutedEventArgs e)
    {
        var next = _loc.CurrentLanguage == LanguageCode.Persian ? LanguageCode.English : LanguageCode.Persian;
        await _personalization.ApplyLanguageAsync(next);
        Refresh();
    }

    private void OnToggleFullScreenClick(object sender, RoutedEventArgs e) => FullScreenToggleRequested?.Invoke(this, EventArgs.Empty);

    private async void OnToggleDndClick(object sender, RoutedEventArgs e)
    {
        var p = _settings.Current;
        p.DoNotDisturb = !p.DoNotDisturb;
        await _settings.SavePreferencesAsync(p);
        Refresh();
    }

    private void OnClearAllClick(object sender, RoutedEventArgs e) => _notifications.ClearAll();
}
