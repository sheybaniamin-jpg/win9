using Windows9.Core.Constants;
using Windows9.Core.Models;
using Windows9.Core.Services;
using Windows9.Core.Services.Database;
using Windows9.Core.Utilities;
using Xunit;

namespace Core.Tests;

public sealed class DatabaseAndCoreTests : IDisposable
{
    private readonly string _tempDir;
    private readonly string _dbPath;

    public DatabaseAndCoreTests()
    {
        _tempDir = Path.Combine(Path.GetTempPath(), $"win9-core-tests-{Guid.NewGuid():N}");
        Directory.CreateDirectory(_tempDir);
        _dbPath = Path.Combine(_tempDir, "windows9-test.db");
    }

    public void Dispose()
    {
        try
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (Directory.Exists(_tempDir)) Directory.Delete(_tempDir, recursive: true);
        }
        catch { }
    }

    [Fact]
    public void ProductIdentity_MatchesOfficialSpecification()
    {
        Assert.Equal("Windows 9 Performance Edition", ProductInfo.ProductName);
        Assert.Equal("9.0.0", ProductInfo.VersionString);
        Assert.Equal(9000, ProductInfo.BuildNumber);
        Assert.Equal("x64", ProductInfo.Architecture);
    }

    [Fact]
    public async Task DatabaseMigrations_ApplyCleanlyAndPersistAcrossRestart()
    {
        var db1 = new SqliteDatabaseService(_dbPath);
        await db1.InitializeAsync();
        Assert.Equal(2, await db1.GetSchemaVersionAsync());

        var settings1 = new SettingsService(db1);
        await settings1.LoadAsync();
        Assert.Equal(LanguageCode.Persian, settings1.Current.Language); // Persian initial default

        settings1.Current.Theme = ThemeMode.Light;
        settings1.Current.TaskbarPosition = TaskbarPosition.Top;
        settings1.Current.PerformancePollingIntervalMs = 3000;
        await settings1.SavePreferencesAsync(settings1.Current);

        await settings1.SaveDesktopItemsAsync(
        [
            new DesktopItem { Id = "item-1", Name = "Performance Center", Kind = DesktopItemKind.BuiltInApp, BuiltInAppKey = nameof(BuiltInAppId.PerformanceCenter), PosX = 128, PosY = 228 }
        ]);

        await settings1.UpsertCalendarEventAsync(new CalendarEventItem
        {
            Id = "ev-1",
            Title = "Release Review",
            Date = new DateOnly(2026, 11, 28),
            StartTime = new TimeOnly(10, 0),
            EndTime = new TimeOnly(11, 0)
        });

        await settings1.UpsertAlarmAsync(new AlarmItem
        {
            Id = "al-1",
            Label = "Standup",
            Time = new TimeOnly(9, 30),
            IsEnabled = true
        });

        // Simulate full application restart with fresh instances
        var db2 = new SqliteDatabaseService(_dbPath);
        var settings2 = new SettingsService(db2);
        await settings2.LoadAsync();

        Assert.Equal(ThemeMode.Light, settings2.Current.Theme);
        Assert.Equal(TaskbarPosition.Top, settings2.Current.TaskbarPosition);
        Assert.Equal(3000, settings2.Current.PerformancePollingIntervalMs);

        var desktopItems = await settings2.LoadDesktopItemsAsync();
        Assert.Single(desktopItems);
        Assert.Equal(128, desktopItems[0].PosX);

        var events = await settings2.LoadCalendarEventsAsync();
        Assert.Single(events);
        Assert.Equal("Release Review", events[0].Title);

        var alarms = await settings2.LoadAlarmsAsync();
        Assert.Single(alarms);
        Assert.Equal("Standup", alarms[0].Label);
    }

    [Fact]
    public async Task DatabaseBackupAndRestore_PreservesData()
    {
        var db = new SqliteDatabaseService(_dbPath);
        var settings = new SettingsService(db);
        await settings.LoadAsync();
        settings.Current.AccountDisplayName = "Amin";
        await settings.SavePreferencesAsync(settings.Current);

        var backupFile = Path.Combine(_tempDir, "backup.db");
        await db.CreateBackupAsync(backupFile);
        Assert.True(File.Exists(backupFile));

        settings.Current.AccountDisplayName = "Modified";
        await settings.SavePreferencesAsync(settings.Current);

        await db.RestoreFromBackupAsync(backupFile);
        await settings.LoadAsync();
        Assert.Equal("Amin", settings.Current.AccountDisplayName);
    }

    [Fact]
    public void Localization_DefaultsToPersianRtlAndSwitchesToEnglishLtr()
    {
        var loc = new LocalizationService();
        Assert.Equal(LanguageCode.Persian, loc.CurrentLanguage);
        Assert.True(loc.IsRightToLeft);
        Assert.Contains("ویندوز ۹", loc.Get("Product.Name"));

        loc.SetLanguage(LanguageCode.English);
        Assert.False(loc.IsRightToLeft);
        Assert.Equal("Windows 9 Performance Edition", loc.Get("Product.Name"));
    }

    [Fact]
    public void PathValidator_BlocksUnsafeNamesAndCommandInjection()
    {
        Assert.True(PathValidator.IsValidFileOrFolderName("Report_2026.txt"));
        Assert.False(PathValidator.IsValidFileOrFolderName("CON"));
        Assert.False(PathValidator.IsValidFileOrFolderName("bad/name.txt"));
        Assert.False(PathValidator.IsValidFileOrFolderName(".."));

        Assert.False(PathValidator.IsValidatedExecutablePath(@"C:\Windows\notepad.exe && calc.exe"));
        Assert.False(PathValidator.IsValidatedExecutablePath(@"C:\Windows\cmd.exe; dir"));

        Assert.True(PathValidator.IsValidHttpsUrl("https://updates.example.com/manifest.json"));
        Assert.False(PathValidator.IsValidHttpsUrl("http://insecure.example.com/manifest.json"));

        Assert.True(PathValidator.IsValidWindowsSettingsUri("ms-settings:display"));
        Assert.False(PathValidator.IsValidWindowsSettingsUri("cmd.exe /c whoami"));

        Assert.False(PathValidator.IsSafeZipExtractDestination(_tempDir, "../../outside.dll", out _));
        Assert.True(PathValidator.IsSafeZipExtractDestination(_tempDir, "Assets/windows9.ico", out _));
    }

    [Fact]
    public void ScientificCalculator_EvaluatesStandardScientificMemoryAndHistory()
    {
        var calc = new ScientificCalculatorEngine { UseDegrees = true };

        var (ok1, v1, _, _) = calc.Evaluate("(12 + 8) * 3 - 10 / 2");
        Assert.True(ok1);
        Assert.Equal(55, v1, 6);

        var (ok2, v2, _, _) = calc.Evaluate("sin(30) + sqrt(81) + 5!");
        Assert.True(ok2);
        Assert.Equal(129.5, v2, 6);

        var (ok3, v3, _, _) = calc.Evaluate("200 * 15%");
        Assert.True(ok3);
        Assert.Equal(30, v3, 6);

        var (okErr, _, _, _) = calc.Evaluate("10 / 0");
        Assert.False(okErr);

        calc.MemoryStore(42);
        calc.MemoryAdd(8);
        calc.MemorySubtract(5);
        Assert.Equal(45, calc.MemoryRecall(), 6);
        Assert.Equal(3, calc.History.Count);
    }
}
