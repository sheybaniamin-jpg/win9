using System.Collections.ObjectModel;
using System.Diagnostics;
using System.Globalization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views.Apps;

public sealed partial class ClockAppView : UserControl
{
    private readonly ISettingsService _settings;
    private readonly INotificationService _notifications;
    private readonly DispatcherTimer _tickTimer = new();
    private readonly Stopwatch _stopwatch = new();
    private readonly ObservableCollection<string> _laps = [];
    private List<AlarmItem> _alarms = [];

    private TimeSpan _timerRemaining = TimeSpan.FromMinutes(5);
    private bool _timerRunning;

    public ClockAppView()
    {
        InitializeComponent();
        _settings = App.Services.GetRequiredService<ISettingsService>();
        _notifications = App.Services.GetRequiredService<INotificationService>();
        LapsList.ItemsSource = _laps;

        _tickTimer.Interval = TimeSpan.FromMilliseconds(100);
        _tickTimer.Tick += OnTick;

        Loaded += async (_, _) =>
        {
            await ReloadAlarmsAsync();
            UpdateClockLabels();
            _tickTimer.Start();
        };
        Unloaded += (_, _) => _tickTimer.Stop();
    }

    private void OnTick(object? sender, object e)
    {
        UpdateClockLabels();

        if (_stopwatch.IsRunning)
        {
            var ts = _stopwatch.Elapsed;
            StopwatchText.Text = $"{(int)ts.TotalHours:00}:{ts.Minutes:00}:{ts.Seconds:00}.{ts.Milliseconds / 10:00}";
        }

        if (_timerRunning)
        {
            _timerRemaining -= TimeSpan.FromMilliseconds(100);
            if (_timerRemaining <= TimeSpan.Zero)
            {
                _timerRemaining = TimeSpan.Zero;
                _timerRunning = false;
                _notifications.Publish("Timer Finished", "Your countdown timer has completed.", NotificationSeverity.Success, "Clock");
            }
            TimerDisplayText.Text = $"{(int)_timerRemaining.TotalHours:00}:{_timerRemaining.Minutes:00}:{_timerRemaining.Seconds:00}";
        }

        CheckAlarms();
    }

    private void UpdateClockLabels()
    {
        var now = DateTime.Now;
        BigClockText.Text = now.ToString("HH:mm:ss");
        GregorianDateText.Text = now.ToString("dddd, MMMM dd, yyyy");
        PersianDateText.Text = FormatHelper.FormatPersianDate(now);
    }

    private async void CheckAlarms()
    {
        var now = DateTime.Now;
        var today = DateOnly.FromDateTime(now);
        foreach (var alarm in _alarms.Where(a => a.IsEnabled))
        {
            if (alarm.LastTriggeredDate == today) continue;
            if (now.Hour == alarm.Time.Hour && now.Minute == alarm.Time.Minute && now.Second == 0)
            {
                alarm.LastTriggeredDate = today;
                await _settings.UpsertAlarmAsync(alarm);
                _notifications.Publish("Alarm", $"{alarm.Time:HH:mm} — {alarm.Label}", NotificationSeverity.Warning, "Clock");
            }
        }
    }

    private void OnTabClick(object sender, RoutedEventArgs e)
    {
        if (sender is not Button btn) return;
        var tag = btn.Tag as string;
        ClockPanel.Visibility = tag == "clock" ? Visibility.Visible : Visibility.Collapsed;
        StopwatchPanel.Visibility = tag == "stopwatch" ? Visibility.Visible : Visibility.Collapsed;
        TimerPanel.Visibility = tag == "timer" ? Visibility.Visible : Visibility.Collapsed;
        AlarmsPanel.Visibility = tag == "alarms" ? Visibility.Visible : Visibility.Collapsed;
    }

    private void OnStopwatchStartStop(object sender, RoutedEventArgs e)
    {
        if (_stopwatch.IsRunning)
        {
            _stopwatch.Stop();
            BtnSwStartStop.Content = "Start";
        }
        else
        {
            _stopwatch.Start();
            BtnSwStartStop.Content = "Pause";
        }
    }

    private void OnStopwatchLap(object sender, RoutedEventArgs e)
    {
        var ts = _stopwatch.Elapsed;
        _laps.Insert(0, $"Lap {_laps.Count + 1}: {(int)ts.TotalHours:00}:{ts.Minutes:00}:{ts.Seconds:00}.{ts.Milliseconds / 10:00}");
    }

    private void OnStopwatchReset(object sender, RoutedEventArgs e)
    {
        _stopwatch.Reset();
        _laps.Clear();
        StopwatchText.Text = "00:00:00.00";
        BtnSwStartStop.Content = "Start";
    }

    private void OnTimerStart(object sender, RoutedEventArgs e)
    {
        if (!_timerRunning)
        {
            if (_timerRemaining <= TimeSpan.Zero)
            {
                var mins = int.TryParse(TimerMinutesBox.Text, out var m) ? Math.Max(0, m) : 0;
                var secs = int.TryParse(TimerSecondsBox.Text, out var s) ? Math.Max(0, s) : 0;
                _timerRemaining = TimeSpan.FromSeconds(mins * 60 + secs);
            }
            if (_timerRemaining > TimeSpan.Zero) _timerRunning = true;
        }
    }

    private void OnTimerPause(object sender, RoutedEventArgs e) => _timerRunning = false;

    private void OnTimerReset(object sender, RoutedEventArgs e)
    {
        _timerRunning = false;
        var mins = int.TryParse(TimerMinutesBox.Text, out var m) ? Math.Max(0, m) : 5;
        var secs = int.TryParse(TimerSecondsBox.Text, out var s) ? Math.Max(0, s) : 0;
        _timerRemaining = TimeSpan.FromSeconds(mins * 60 + secs);
        TimerDisplayText.Text = $"{(int)_timerRemaining.TotalHours:00}:{_timerRemaining.Minutes:00}:{_timerRemaining.Seconds:00}";
    }

    private async Task ReloadAlarmsAsync()
    {
        _alarms = await _settings.LoadAlarmsAsync();
        AlarmsListView.ItemsSource = _alarms;
    }

    private async void OnAddAlarmClick(object sender, RoutedEventArgs e)
    {
        if (!TimeOnly.TryParse(AlarmTimeBox.Text, CultureInfo.InvariantCulture, out var t))
        {
            return;
        }

        await _settings.UpsertAlarmAsync(new AlarmItem
        {
            Time = t,
            Label = string.IsNullOrWhiteSpace(AlarmLabelBox.Text) ? "Alarm" : AlarmLabelBox.Text.Trim(),
            IsEnabled = true
        });
        AlarmLabelBox.Text = string.Empty;
        await ReloadAlarmsAsync();
    }

    private async void OnDeleteAlarmClick(object sender, RoutedEventArgs e)
    {
        if (AlarmsListView.SelectedItem is not AlarmItem item) return;
        await _settings.DeleteAlarmAsync(item.Id);
        await ReloadAlarmsAsync();
    }
}
