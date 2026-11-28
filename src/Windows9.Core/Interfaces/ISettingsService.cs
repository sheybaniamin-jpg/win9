using Windows9.Core.Models;

namespace Windows9.Core.Interfaces;

public interface ISettingsService
{
    UserPreferences Current { get; }
    event EventHandler<UserPreferences>? PreferencesChanged;

    Task LoadAsync(CancellationToken cancellationToken = default);
    Task SavePreferencesAsync(UserPreferences preferences, CancellationToken cancellationToken = default);

    Task<List<DesktopItem>> LoadDesktopItemsAsync(CancellationToken cancellationToken = default);
    Task SaveDesktopItemsAsync(IEnumerable<DesktopItem> items, CancellationToken cancellationToken = default);

    Task<List<ApplicationEntry>> LoadStoredApplicationsAsync(CancellationToken cancellationToken = default);
    Task UpsertApplicationAsync(ApplicationEntry app, CancellationToken cancellationToken = default);
    Task DeleteApplicationAsync(string appId, CancellationToken cancellationToken = default);

    Task<List<CalendarEventItem>> LoadCalendarEventsAsync(CancellationToken cancellationToken = default);
    Task UpsertCalendarEventAsync(CalendarEventItem item, CancellationToken cancellationToken = default);
    Task DeleteCalendarEventAsync(string eventId, CancellationToken cancellationToken = default);

    Task<List<AlarmItem>> LoadAlarmsAsync(CancellationToken cancellationToken = default);
    Task UpsertAlarmAsync(AlarmItem alarm, CancellationToken cancellationToken = default);
    Task DeleteAlarmAsync(string alarmId, CancellationToken cancellationToken = default);

    Task<List<string>> LoadRecentFilesAsync(int limit = 25, CancellationToken cancellationToken = default);
    Task RecordRecentFileAsync(string filePath, CancellationToken cancellationToken = default);

    Task<List<UpdateHistoryEntry>> LoadUpdateHistoryAsync(CancellationToken cancellationToken = default);
    Task AddUpdateHistoryAsync(UpdateHistoryEntry entry, CancellationToken cancellationToken = default);
}
