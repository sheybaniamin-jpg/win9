using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Windows9.App.ViewModels;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Services;
using Windows9.Core.Services.Database;
using Windows9.Platform.FileSystem;
using Windows9.Platform.HardwareMonitoring;
using Windows9.Platform.ProcessManagement;
using Windows9.Platform.WindowsApi;
using Windows9.Services.ApplicationLauncher;
using Windows9.Services.FileManager;
using Windows9.Services.Notifications;
using Windows9.Services.Performance;
using Windows9.Services.Personalization;
using Windows9.Services.Updates;

namespace Windows9.App;

public partial class App : Application
{
    public static IServiceProvider Services { get; private set; } = null!;
    public static MainWindow? MainWindowInstance { get; private set; }
    public static nint MainWindowHandle { get; private set; }

    public App()
    {
        InitializeComponent();
        UnhandledException += OnUnhandledException;
        Services = ConfigureServices();
    }

    private static IServiceProvider ConfigureServices()
    {
        var services = new ServiceCollection();

        // Core & SQLite persistence
        services.AddSingleton<IDatabaseService>(_ => new SqliteDatabaseService());
        services.AddSingleton<ISettingsService, SettingsService>();
        services.AddSingleton<ILocalizationService, LocalizationService>();

        // Real Windows Platform layer
        services.AddSingleton<IFileSystemPlatform, WindowsFileSystemPlatform>();
        services.AddSingleton<IProcessPlatform, WindowsProcessPlatform>();
        services.AddSingleton<IHardwareMonitorPlatform, WindowsHardwareMonitorPlatform>();
        services.AddSingleton<IWindowInteropPlatform, WindowInteropPlatform>();

        // Application Services
        services.AddSingleton<IApplicationLauncherService, ApplicationLauncherService>();
        services.AddSingleton<IFileManagerService, FileManagerService>();
        services.AddSingleton<IPerformanceService, PerformanceService>();
        services.AddSingleton<IPersonalizationService, PersonalizationService>();
        services.AddSingleton<INotificationService, NotificationService>();
        services.AddSingleton<IUpdateService>(sp => new UpdateService(sp.GetRequiredService<ISettingsService>()));

        // ViewModels
        services.AddSingleton<ShellViewModel>();
        services.AddTransient<FileExplorerViewModel>();
        services.AddTransient<PerformanceCenterViewModel>();
        services.AddTransient<SettingsViewModel>();

        return services.BuildServiceProvider();
    }

    protected override async void OnLaunched(LaunchActivatedEventArgs args)
    {
        try
        {
            var settings = Services.GetRequiredService<ISettingsService>();
            await settings.LoadAsync();

            var localization = Services.GetRequiredService<ILocalizationService>();
            localization.SetLanguage(settings.Current.Language);

            var mainWindow = new MainWindow(
                Services.GetRequiredService<ShellViewModel>(),
                settings,
                localization,
                Services.GetRequiredService<IPersonalizationService>(),
                Services.GetRequiredService<INotificationService>(),
                Services.GetRequiredService<IFileSystemPlatform>());

            MainWindowInstance = mainWindow;
            MainWindowHandle = WinRT.Interop.WindowNative.GetWindowHandle(mainWindow);
            mainWindow.Activate();
        }
        catch (Exception ex)
        {
            LogCrash(ex);
            throw;
        }
    }

    private static void OnUnhandledException(object sender, Microsoft.UI.Xaml.UnhandledExceptionEventArgs e)
    {
        LogCrash(e.Exception);
        e.Handled = true;
    }

    private static void LogCrash(Exception ex)
    {
        try
        {
            Directory.CreateDirectory(ProductInfo.LogsDirectory);
            var logFile = System.IO.Path.Combine(ProductInfo.LogsDirectory, $"app-{DateTime.UtcNow:yyyyMMdd}.log");
            File.AppendAllText(logFile, $"[{DateTimeOffset.UtcNow:O}] {ex}{Environment.NewLine}");
        }
        catch
        {
            // Never throw from crash logger
        }
    }
}
