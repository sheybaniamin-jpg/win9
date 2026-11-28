using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Services.Notifications;

public sealed class NotificationService : INotificationService
{
    private readonly ISettingsService _settings;
    private readonly List<NotificationItem> _items = [];
    private readonly object _lock = new();

    public event EventHandler? NotificationsChanged;

    public NotificationService(ISettingsService settings)
    {
        _settings = settings;
    }

    public IReadOnlyList<NotificationItem> Notifications
    {
        get { lock (_lock) return _items.ToList(); }
    }

    public int UnreadCount
    {
        get { lock (_lock) return _items.Count(n => !n.IsRead); }
    }

    public void Publish(string title, string message, NotificationSeverity severity = NotificationSeverity.Info, string source = "Windows 9")
    {
        lock (_lock)
        {
            _items.Insert(0, new NotificationItem
            {
                Title = title,
                Message = message,
                Severity = severity,
                Source = source,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                IsRead = _settings.Current.DoNotDisturb
            });

            if (_items.Count > 100)
            {
                _items.RemoveRange(100, _items.Count - 100);
            }
        }

        NotificationsChanged?.Invoke(this, EventArgs.Empty);
    }

    public void MarkAllRead()
    {
        lock (_lock)
        {
            foreach (var item in _items)
            {
                item.IsRead = true;
            }
        }

        NotificationsChanged?.Invoke(this, EventArgs.Empty);
    }

    public void Dismiss(string notificationId)
    {
        lock (_lock)
        {
            _items.RemoveAll(n => n.Id.Equals(notificationId, StringComparison.OrdinalIgnoreCase));
        }

        NotificationsChanged?.Invoke(this, EventArgs.Empty);
    }

    public void ClearAll()
    {
        lock (_lock)
        {
            _items.Clear();
        }

        NotificationsChanged?.Invoke(this, EventArgs.Empty);
    }
}
