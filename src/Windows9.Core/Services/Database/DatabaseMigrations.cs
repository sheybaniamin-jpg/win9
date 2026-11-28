namespace Windows9.Core.Services.Database;

public sealed record DatabaseMigration(int Version, string Name, string Sql);

public static class DatabaseMigrations
{
    public static IReadOnlyList<DatabaseMigration> All { get; } =
    [
        new DatabaseMigration(
            1,
            "InitialSchema",
            """
            CREATE TABLE IF NOT EXISTS SchemaMigrations (
                Version INTEGER PRIMARY KEY,
                Name TEXT NOT NULL,
                AppliedUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS Preferences (
                Key TEXT PRIMARY KEY,
                ValueJson TEXT NOT NULL,
                UpdatedUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS DesktopItems (
                Id TEXT PRIMARY KEY,
                Name TEXT NOT NULL,
                Kind INTEGER NOT NULL,
                TargetPath TEXT NOT NULL,
                BuiltInAppKey TEXT NULL,
                IconGlyph TEXT NOT NULL,
                GridColumn INTEGER NOT NULL,
                GridRow INTEGER NOT NULL,
                PosX REAL NOT NULL,
                PosY REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS Applications (
                Id TEXT PRIMARY KEY,
                DisplayName TEXT NOT NULL,
                ExecutablePath TEXT NOT NULL,
                Arguments TEXT NULL,
                WorkingDirectory TEXT NULL,
                ShortcutFilePath TEXT NULL,
                Category TEXT NULL,
                IconGlyph TEXT NOT NULL,
                IsBuiltIn INTEGER NOT NULL,
                BuiltInAppKey TEXT NULL,
                IsPinnedStart INTEGER NOT NULL,
                PinnedOrder INTEGER NOT NULL,
                IsPinnedTaskbar INTEGER NOT NULL,
                LaunchCount INTEGER NOT NULL,
                LastLaunchedUtc TEXT NULL
            );

            CREATE TABLE IF NOT EXISTS CalendarEvents (
                Id TEXT PRIMARY KEY,
                Title TEXT NOT NULL,
                Description TEXT NOT NULL,
                EventDate TEXT NOT NULL,
                StartTime TEXT NOT NULL,
                EndTime TEXT NOT NULL,
                ColorHex TEXT NOT NULL,
                CreatedUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS RecentFiles (
                FilePath TEXT PRIMARY KEY,
                LastOpenedUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS UpdateHistory (
                Id TEXT PRIMARY KEY,
                FromVersion TEXT NOT NULL,
                ToVersion TEXT NOT NULL,
                ToBuild INTEGER NOT NULL,
                Channel TEXT NOT NULL,
                Status TEXT NOT NULL,
                Notes TEXT NOT NULL,
                TimestampUtc TEXT NOT NULL
            );
            """),
        new DatabaseMigration(
            2,
            "AddAlarmsAndIndexes",
            """
            CREATE TABLE IF NOT EXISTS Alarms (
                Id TEXT PRIMARY KEY,
                Label TEXT NOT NULL,
                AlarmTime TEXT NOT NULL,
                IsEnabled INTEGER NOT NULL,
                LastTriggeredDate TEXT NULL
            );

            CREATE INDEX IF NOT EXISTS IX_CalendarEvents_EventDate ON CalendarEvents(EventDate);
            CREATE INDEX IF NOT EXISTS IX_RecentFiles_LastOpenedUtc ON RecentFiles(LastOpenedUtc DESC);
            CREATE INDEX IF NOT EXISTS IX_UpdateHistory_TimestampUtc ON UpdateHistory(TimestampUtc DESC);
            CREATE INDEX IF NOT EXISTS IX_Applications_PinnedOrder ON Applications(IsPinnedStart, PinnedOrder);
            """)
    ];
}
