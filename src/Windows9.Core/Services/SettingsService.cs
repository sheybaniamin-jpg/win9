using System.Globalization;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Core.Services;

public sealed class SettingsService : ISettingsService
{
    private const string PreferencesKey = "user_preferences_v1";
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = true,
        PropertyNameCaseInsensitive = true
    };

    private readonly IDatabaseService _database;
    private UserPreferences _current = new();

    public UserPreferences Current => _current;
    public event EventHandler<UserPreferences>? PreferencesChanged;

    public SettingsService(IDatabaseService database)
    {
        _database = database;
    }

    public async Task LoadAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT ValueJson FROM Preferences WHERE Key = $key;";
        cmd.Parameters.AddWithValue("$key", PreferencesKey);

        var json = await cmd.ExecuteScalarAsync(cancellationToken).ConfigureAwait(false) as string;
        if (!string.IsNullOrWhiteSpace(json))
        {
            var loaded = JsonSerializer.Deserialize<UserPreferences>(json, JsonOptions);
            if (loaded is not null)
            {
                _current = loaded;
                NormalizePreferences(_current);
                PreferencesChanged?.Invoke(this, _current);
                return;
            }
        }

        // First run: persist initial defaults (Persian RTL, Dark theme, sensible 2000ms polling)
        NormalizePreferences(_current);
        await SavePreferencesAsync(_current, cancellationToken).ConfigureAwait(false);
    }

    public async Task SavePreferencesAsync(UserPreferences preferences, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        NormalizePreferences(preferences);
        _current = preferences;

        var json = JsonSerializer.Serialize(preferences, JsonOptions);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO Preferences (Key, ValueJson, UpdatedUtc)
            VALUES ($key, $val, $utc)
            ON CONFLICT(Key) DO UPDATE SET ValueJson = excluded.ValueJson, UpdatedUtc = excluded.UpdatedUtc;
            """;
        cmd.Parameters.AddWithValue("$key", PreferencesKey);
        cmd.Parameters.AddWithValue("$val", json);
        cmd.Parameters.AddWithValue("$utc", DateTimeOffset.UtcNow.ToString("O"));
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);

        PreferencesChanged?.Invoke(this, _current);
    }

    public async Task<List<DesktopItem>> LoadDesktopItemsAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var items = new List<DesktopItem>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            "SELECT Id, Name, Kind, TargetPath, BuiltInAppKey, IconGlyph, GridColumn, GridRow, PosX, PosY FROM DesktopItems ORDER BY GridColumn, GridRow;";

        await using var reader = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            items.Add(new DesktopItem
            {
                Id = reader.GetString(0),
                Name = reader.GetString(1),
                Kind = (DesktopItemKind)reader.GetInt32(2),
                TargetPath = reader.GetString(3),
                BuiltInAppKey = reader.IsDBNull(4) ? null : reader.GetString(4),
                IconGlyph = reader.GetString(5),
                GridColumn = reader.GetInt32(6),
                GridRow = reader.GetInt32(7),
                PosX = reader.GetDouble(8),
                PosY = reader.GetDouble(9)
            });
        }

        return items;
    }

    public async Task SaveDesktopItemsAsync(IEnumerable<DesktopItem> items, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var tx = (SqliteTransaction)await conn.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        try
        {
            await using (var del = conn.CreateCommand())
            {
                del.Transaction = tx;
                del.CommandText = "DELETE FROM DesktopItems;";
                await del.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
            }

            foreach (var item in items)
            {
                await using var ins = conn.CreateCommand();
                ins.Transaction = tx;
                ins.CommandText =
                    """
                    INSERT INTO DesktopItems (Id, Name, Kind, TargetPath, BuiltInAppKey, IconGlyph, GridColumn, GridRow, PosX, PosY)
                    VALUES ($id, $name, $kind, $target, $builtin, $glyph, $col, $row, $x, $y);
                    """;
                ins.Parameters.AddWithValue("$id", item.Id);
                ins.Parameters.AddWithValue("$name", item.Name);
                ins.Parameters.AddWithValue("$kind", (int)item.Kind);
                ins.Parameters.AddWithValue("$target", item.TargetPath);
                ins.Parameters.AddWithValue("$builtin", (object?)item.BuiltInAppKey ?? DBNull.Value);
                ins.Parameters.AddWithValue("$glyph", item.IconGlyph);
                ins.Parameters.AddWithValue("$col", item.GridColumn);
                ins.Parameters.AddWithValue("$row", item.GridRow);
                ins.Parameters.AddWithValue("$x", item.PosX);
                ins.Parameters.AddWithValue("$y", item.PosY);
                await ins.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
            }

            await tx.CommitAsync(cancellationToken).ConfigureAwait(false);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken).ConfigureAwait(false);
            throw;
        }
    }

    public async Task<List<ApplicationEntry>> LoadStoredApplicationsAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var list = new List<ApplicationEntry>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            SELECT Id, DisplayName, ExecutablePath, Arguments, WorkingDirectory, ShortcutFilePath,
                   Category, IconGlyph, IsBuiltIn, BuiltInAppKey, IsPinnedStart, PinnedOrder,
                   IsPinnedTaskbar, LaunchCount, LastLaunchedUtc
            FROM Applications;
            """;

        await using var r = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await r.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            DateTimeOffset? lastLaunched = null;
            if (!r.IsDBNull(14) && DateTimeOffset.TryParse(r.GetString(14), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var dto))
            {
                lastLaunched = dto;
            }

            list.Add(new ApplicationEntry
            {
                Id = r.GetString(0),
                DisplayName = r.GetString(1),
                ExecutablePath = r.GetString(2),
                Arguments = r.IsDBNull(3) ? null : r.GetString(3),
                WorkingDirectory = r.IsDBNull(4) ? null : r.GetString(4),
                ShortcutFilePath = r.IsDBNull(5) ? null : r.GetString(5),
                Category = r.IsDBNull(6) ? null : r.GetString(6),
                IconGlyph = r.GetString(7),
                IsBuiltIn = r.GetInt32(8) != 0,
                BuiltInAppKey = r.IsDBNull(9) ? null : r.GetString(9),
                IsPinnedStart = r.GetInt32(10) != 0,
                PinnedOrder = r.GetInt32(11),
                IsPinnedTaskbar = r.GetInt32(12) != 0,
                LaunchCount = r.GetInt32(13),
                LastLaunchedUtc = lastLaunched
            });
        }

        return list;
    }

    public async Task UpsertApplicationAsync(ApplicationEntry app, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO Applications (
                Id, DisplayName, ExecutablePath, Arguments, WorkingDirectory, ShortcutFilePath,
                Category, IconGlyph, IsBuiltIn, BuiltInAppKey, IsPinnedStart, PinnedOrder,
                IsPinnedTaskbar, LaunchCount, LastLaunchedUtc
            )
            VALUES (
                $id, $name, $exe, $args, $wd, $lnk,
                $cat, $glyph, $builtIn, $builtKey, $pinStart, $pinOrder,
                $pinTaskbar, $launches, $lastUtc
            )
            ON CONFLICT(Id) DO UPDATE SET
                DisplayName = excluded.DisplayName,
                ExecutablePath = excluded.ExecutablePath,
                Arguments = excluded.Arguments,
                WorkingDirectory = excluded.WorkingDirectory,
                ShortcutFilePath = excluded.ShortcutFilePath,
                Category = excluded.Category,
                IconGlyph = excluded.IconGlyph,
                IsBuiltIn = excluded.IsBuiltIn,
                BuiltInAppKey = excluded.BuiltInAppKey,
                IsPinnedStart = excluded.IsPinnedStart,
                PinnedOrder = excluded.PinnedOrder,
                IsPinnedTaskbar = excluded.IsPinnedTaskbar,
                LaunchCount = excluded.LaunchCount,
                LastLaunchedUtc = excluded.LastLaunchedUtc;
            """;
        cmd.Parameters.AddWithValue("$id", app.Id);
        cmd.Parameters.AddWithValue("$name", app.DisplayName);
        cmd.Parameters.AddWithValue("$exe", app.ExecutablePath);
        cmd.Parameters.AddWithValue("$args", (object?)app.Arguments ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$wd", (object?)app.WorkingDirectory ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$lnk", (object?)app.ShortcutFilePath ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$cat", (object?)app.Category ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$glyph", app.IconGlyph);
        cmd.Parameters.AddWithValue("$builtIn", app.IsBuiltIn ? 1 : 0);
        cmd.Parameters.AddWithValue("$builtKey", (object?)app.BuiltInAppKey ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$pinStart", app.IsPinnedStart ? 1 : 0);
        cmd.Parameters.AddWithValue("$pinOrder", app.PinnedOrder);
        cmd.Parameters.AddWithValue("$pinTaskbar", app.IsPinnedTaskbar ? 1 : 0);
        cmd.Parameters.AddWithValue("$launches", app.LaunchCount);
        cmd.Parameters.AddWithValue("$lastUtc", app.LastLaunchedUtc.HasValue ? app.LastLaunchedUtc.Value.ToString("O") : DBNull.Value);
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task DeleteApplicationAsync(string appId, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM Applications WHERE Id = $id;";
        cmd.Parameters.AddWithValue("$id", appId);
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<List<CalendarEventItem>> LoadCalendarEventsAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var list = new List<CalendarEventItem>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT Id, Title, Description, EventDate, StartTime, EndTime, ColorHex, CreatedUtc FROM CalendarEvents ORDER BY EventDate, StartTime;";

        await using var r = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await r.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            list.Add(new CalendarEventItem
            {
                Id = r.GetString(0),
                Title = r.GetString(1),
                Description = r.GetString(2),
                Date = DateOnly.Parse(r.GetString(3), CultureInfo.InvariantCulture),
                StartTime = TimeOnly.Parse(r.GetString(4), CultureInfo.InvariantCulture),
                EndTime = TimeOnly.Parse(r.GetString(5), CultureInfo.InvariantCulture),
                ColorHex = r.GetString(6),
                CreatedUtc = DateTimeOffset.Parse(r.GetString(7), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind)
            });
        }

        return list;
    }

    public async Task UpsertCalendarEventAsync(CalendarEventItem item, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO CalendarEvents (Id, Title, Description, EventDate, StartTime, EndTime, ColorHex, CreatedUtc)
            VALUES ($id, $title, $desc, $date, $start, $end, $color, $created)
            ON CONFLICT(Id) DO UPDATE SET
                Title = excluded.Title,
                Description = excluded.Description,
                EventDate = excluded.EventDate,
                StartTime = excluded.StartTime,
                EndTime = excluded.EndTime,
                ColorHex = excluded.ColorHex;
            """;
        cmd.Parameters.AddWithValue("$id", item.Id);
        cmd.Parameters.AddWithValue("$title", item.Title);
        cmd.Parameters.AddWithValue("$desc", item.Description);
        cmd.Parameters.AddWithValue("$date", item.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
        cmd.Parameters.AddWithValue("$start", item.StartTime.ToString("HH:mm", CultureInfo.InvariantCulture));
        cmd.Parameters.AddWithValue("$end", item.EndTime.ToString("HH:mm", CultureInfo.InvariantCulture));
        cmd.Parameters.AddWithValue("$color", item.ColorHex);
        cmd.Parameters.AddWithValue("$created", item.CreatedUtc.ToString("O"));
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task DeleteCalendarEventAsync(string eventId, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM CalendarEvents WHERE Id = $id;";
        cmd.Parameters.AddWithValue("$id", eventId);
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<List<AlarmItem>> LoadAlarmsAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var list = new List<AlarmItem>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT Id, Label, AlarmTime, IsEnabled, LastTriggeredDate FROM Alarms ORDER BY AlarmTime;";

        await using var r = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await r.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            DateOnly? triggered = null;
            if (!r.IsDBNull(4) && DateOnly.TryParse(r.GetString(4), CultureInfo.InvariantCulture, out var d))
            {
                triggered = d;
            }

            list.Add(new AlarmItem
            {
                Id = r.GetString(0),
                Label = r.GetString(1),
                Time = TimeOnly.Parse(r.GetString(2), CultureInfo.InvariantCulture),
                IsEnabled = r.GetInt32(3) != 0,
                LastTriggeredDate = triggered
            });
        }

        return list;
    }

    public async Task UpsertAlarmAsync(AlarmItem alarm, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO Alarms (Id, Label, AlarmTime, IsEnabled, LastTriggeredDate)
            VALUES ($id, $label, $time, $enabled, $last)
            ON CONFLICT(Id) DO UPDATE SET
                Label = excluded.Label,
                AlarmTime = excluded.AlarmTime,
                IsEnabled = excluded.IsEnabled,
                LastTriggeredDate = excluded.LastTriggeredDate;
            """;
        cmd.Parameters.AddWithValue("$id", alarm.Id);
        cmd.Parameters.AddWithValue("$label", alarm.Label);
        cmd.Parameters.AddWithValue("$time", alarm.Time.ToString("HH:mm", CultureInfo.InvariantCulture));
        cmd.Parameters.AddWithValue("$enabled", alarm.IsEnabled ? 1 : 0);
        cmd.Parameters.AddWithValue("$last", alarm.LastTriggeredDate.HasValue
            ? alarm.LastTriggeredDate.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
            : DBNull.Value);
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task DeleteAlarmAsync(string alarmId, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM Alarms WHERE Id = $id;";
        cmd.Parameters.AddWithValue("$id", alarmId);
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<List<string>> LoadRecentFilesAsync(int limit = 25, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var list = new List<string>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT FilePath FROM RecentFiles ORDER BY LastOpenedUtc DESC LIMIT $lim;";
        cmd.Parameters.AddWithValue("$lim", Math.Clamp(limit, 1, 200));

        await using var r = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await r.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            list.Add(r.GetString(0));
        }

        return list;
    }

    public async Task RecordRecentFileAsync(string filePath, CancellationToken cancellationToken = default)
    {
        if (!_current.SaveRecentFilesHistory || string.IsNullOrWhiteSpace(filePath))
        {
            return;
        }

        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO RecentFiles (FilePath, LastOpenedUtc)
            VALUES ($path, $utc)
            ON CONFLICT(FilePath) DO UPDATE SET LastOpenedUtc = excluded.LastOpenedUtc;
            """;
        cmd.Parameters.AddWithValue("$path", filePath);
        cmd.Parameters.AddWithValue("$utc", DateTimeOffset.UtcNow.ToString("O"));
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    public async Task<List<UpdateHistoryEntry>> LoadUpdateHistoryAsync(CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);
        var list = new List<UpdateHistoryEntry>();

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            "SELECT Id, FromVersion, ToVersion, ToBuild, Channel, Status, Notes, TimestampUtc FROM UpdateHistory ORDER BY TimestampUtc DESC LIMIT 100;";

        await using var r = await cmd.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
        while (await r.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            list.Add(new UpdateHistoryEntry
            {
                Id = r.GetString(0),
                FromVersion = r.GetString(1),
                ToVersion = r.GetString(2),
                ToBuild = r.GetInt32(3),
                Channel = r.GetString(4),
                Status = r.GetString(5),
                Notes = r.GetString(6),
                TimestampUtc = DateTimeOffset.Parse(r.GetString(7), CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind)
            });
        }

        return list;
    }

    public async Task AddUpdateHistoryAsync(UpdateHistoryEntry entry, CancellationToken cancellationToken = default)
    {
        await _database.InitializeAsync(cancellationToken).ConfigureAwait(false);

        await using var conn = _database.CreateConnection();
        await conn.OpenAsync(cancellationToken).ConfigureAwait(false);

        await using var cmd = conn.CreateCommand();
        cmd.CommandText =
            """
            INSERT INTO UpdateHistory (Id, FromVersion, ToVersion, ToBuild, Channel, Status, Notes, TimestampUtc)
            VALUES ($id, $from, $to, $build, $chan, $status, $notes, $utc);
            """;
        cmd.Parameters.AddWithValue("$id", entry.Id);
        cmd.Parameters.AddWithValue("$from", entry.FromVersion);
        cmd.Parameters.AddWithValue("$to", entry.ToVersion);
        cmd.Parameters.AddWithValue("$build", entry.ToBuild);
        cmd.Parameters.AddWithValue("$chan", entry.Channel);
        cmd.Parameters.AddWithValue("$status", entry.Status);
        cmd.Parameters.AddWithValue("$notes", entry.Notes);
        cmd.Parameters.AddWithValue("$utc", entry.TimestampUtc.ToString("O"));
        await cmd.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    private static void NormalizePreferences(UserPreferences p)
    {
        p.PerformancePollingIntervalMs = Math.Clamp(p.PerformancePollingIntervalMs, 1000, 10000);
        p.TaskbarTransparency = Math.Clamp(p.TaskbarTransparency, 0.35, 1.0);
        if (string.IsNullOrWhiteSpace(p.WallpaperPath))
        {
            p.WallpaperPath = p.Theme == ThemeMode.Dark ? "win9-horizon-dark.png" : "win9-horizon-light.png";
        }
        if (string.IsNullOrWhiteSpace(p.AccentColorHex))
        {
            p.AccentColorHex = "#0F6CBD";
        }
        p.ApprovedSearchLocations ??= [];
    }
}
