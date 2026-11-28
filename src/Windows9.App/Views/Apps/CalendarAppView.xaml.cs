using System.Globalization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views.Apps;

public sealed partial class CalendarAppView : UserControl
{
    private readonly ISettingsService _settings;
    private List<CalendarEventItem> _allEvents = [];
    private DateOnly _selectedDate = DateOnly.FromDateTime(DateTime.Today);
    private CalendarEventItem? _editingEvent;

    public CalendarAppView()
    {
        InitializeComponent();
        _settings = App.Services.GetRequiredService<ISettingsService>();
        Loaded += async (_, _) =>
        {
            MonthlyCalendar.SelectedDates.Add(DateTimeOffset.Now);
            await ReloadEventsAsync();
        };
    }

    private async Task ReloadEventsAsync()
    {
        _allEvents = await _settings.LoadCalendarEventsAsync();
        BindDayEvents();
    }

    private void BindDayEvents()
    {
        var dt = _selectedDate.ToDateTime(TimeOnly.MinValue);
        SelectedDayHeader.Text = $"{_selectedDate:yyyy-MM-dd} ({dt:dddd})";
        PersianDateSummary.Text = $"تاریخ شمسی: {FormatHelper.FormatPersianDate(dt)}";

        var dayItems = _allEvents
            .Where(ev => ev.Date == _selectedDate)
            .OrderBy(ev => ev.StartTime)
            .ToList();
        DayEventsList.ItemsSource = dayItems;
    }

    private void OnDateSelected(CalendarView sender, CalendarViewSelectedDatesChangedEventArgs args)
    {
        if (args.AddedDates.Count > 0)
        {
            _selectedDate = DateOnly.FromDateTime(args.AddedDates[0].DateTime);
            _editingEvent = null;
            BindDayEvents();
        }
    }

    private void OnEventSelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (DayEventsList.SelectedItem is CalendarEventItem item)
        {
            _editingEvent = item;
            EventTitleBox.Text = item.Title;
            EventDescBox.Text = item.Description;
            StartTimeBox.Text = item.StartTime.ToString("HH:mm", CultureInfo.InvariantCulture);
            EndTimeBox.Text = item.EndTime.ToString("HH:mm", CultureInfo.InvariantCulture);
        }
    }

    private async void OnSaveEventClick(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(EventTitleBox.Text)) return;

        var start = TimeOnly.TryParse(StartTimeBox.Text, CultureInfo.InvariantCulture, out var st) ? st : new TimeOnly(9, 0);
        var end = TimeOnly.TryParse(EndTimeBox.Text, CultureInfo.InvariantCulture, out var et) ? et : start.AddHours(1);

        var item = _editingEvent ?? new CalendarEventItem();
        item.Title = EventTitleBox.Text.Trim();
        item.Description = EventDescBox.Text.Trim();
        item.Date = _selectedDate;
        item.StartTime = start;
        item.EndTime = end;

        await _settings.UpsertCalendarEventAsync(item);
        _editingEvent = null;
        EventTitleBox.Text = string.Empty;
        EventDescBox.Text = string.Empty;
        await ReloadEventsAsync();
    }

    private async void OnDeleteEventClick(object sender, RoutedEventArgs e)
    {
        if (DayEventsList.SelectedItem is not CalendarEventItem item) return;
        await _settings.DeleteCalendarEventAsync(item.Id);
        _editingEvent = null;
        await ReloadEventsAsync();
    }

    private void OnClearEditorClick(object sender, RoutedEventArgs e)
    {
        _editingEvent = null;
        DayEventsList.SelectedItem = null;
        EventTitleBox.Text = string.Empty;
        EventDescBox.Text = string.Empty;
    }
}
