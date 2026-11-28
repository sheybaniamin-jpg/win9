using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Core.Services;

/// <summary>
/// Bilingual localization engine supporting Persian (fa-IR, RTL — initial default) and English (en-US, LTR).
/// </summary>
public sealed class LocalizationService : ILocalizationService
{
    public LanguageCode CurrentLanguage { get; private set; } = LanguageCode.Persian;
    public bool IsRightToLeft => CurrentLanguage == LanguageCode.Persian;
    public string CultureName => CurrentLanguage == LanguageCode.Persian ? "fa-IR" : "en-US";

    public event EventHandler<LanguageCode>? LanguageChanged;

    public void SetLanguage(LanguageCode language)
    {
        if (CurrentLanguage == language)
        {
            return;
        }

        CurrentLanguage = language;
        LanguageChanged?.Invoke(this, language);
    }

    public string Get(string key)
    {
        var table = CurrentLanguage == LanguageCode.Persian ? PersianStrings : EnglishStrings;
        if (table.TryGetValue(key, out var val))
        {
            return val;
        }

        return EnglishStrings.TryGetValue(key, out var fallback) ? fallback : key;
    }

    public string Format(string key, params object[] args)
    {
        var template = Get(key);
        try
        {
            return string.Format(template, args);
        }
        catch
        {
            return template;
        }
    }

    private static readonly Dictionary<string, string> PersianStrings = new(StringComparer.Ordinal)
    {
        ["Product.Name"] = "ویندوز ۹ نسخه پرفورمنس",
        ["Product.Subtitle"] = "نسخه ۹.۰.۰ — بیلد ۹۰۰۰ (x64)",
        ["Common.Ok"] = "تایید",
        ["Common.Cancel"] = "انصراف",
        ["Common.Save"] = "ذخیره",
        ["Common.Delete"] = "حذف",
        ["Common.Rename"] = "تغییر نام",
        ["Common.Refresh"] = "بازآوری",
        ["Common.Search"] = "جستجو",
        ["Common.Close"] = "بستن",
        ["Common.Open"] = "باز کردن",
        ["Common.Add"] = "افزودن",
        ["Common.Browse"] = "انتخاب مسیر...",
        ["Common.Properties"] = "ویژگی‌ها",
        ["Common.Unavailable"] = "در دسترس نیست",
        ["Common.Confirm"] = "تایید عملیات",

        // Desktop & Shell
        ["Desktop.Refresh"] = "بازآوری دسکتاپ",
        ["Desktop.NewFolder"] = "پوشه جدید",
        ["Desktop.NewTextFile"] = "فایل متنی جدید",
        ["Desktop.AlignToGrid"] = "چیدمان منظم روی شبکه",
        ["Desktop.IconSize"] = "اندازه آیکون‌ها",
        ["Desktop.IconSize.Small"] = "کوچک",
        ["Desktop.IconSize.Medium"] = "متوسط",
        ["Desktop.IconSize.Large"] = "بزرگ",
        ["Desktop.Personalize"] = "شخصی‌سازی",
        ["Desktop.ExitFullScreen"] = "خروج از حالت تمام‌صفحه (Esc / F11)",
        ["Desktop.EnterFullScreen"] = "حالت تمام‌صفحه",
        ["Desktop.AddShortcut"] = "افزودن میانبر برنامه...",
        ["Desktop.OpenLocation"] = "باز کردن محل فایل",

        // Start Menu
        ["Start.Title"] = "منوی شروع",
        ["Start.SearchPlaceholder"] = "جستجوی برنامه‌ها و فایل‌های مجاز...",
        ["Start.Pinned"] = "برنامه‌های سنجاق‌شده",
        ["Start.AllApps"] = "همه برنامه‌ها",
        ["Start.Recent"] = "اخیر",
        ["Start.Frequent"] = "پرکاربرد",
        ["Start.Pin"] = "سنجاق به منوی شروع",
        ["Start.Unpin"] = "حذف سنجاق",
        ["Start.PinTaskbar"] = "سنجاق به نوار وظیفه",
        ["Start.AddApp"] = "افزودن برنامه (.exe)",
        ["Start.Power"] = "تغذیه و خروج",
        ["Start.Power.ExitApp"] = "خروج از ویندوز ۹",
        ["Start.Power.RestartApp"] = "راه‌اندازی مجدد محیط ویندوز ۹",
        ["Start.Power.ExitFullScreen"] = "خروج از تمام‌صفحه",
        ["Start.Power.WindowsSettings"] = "تنظیمات تغذیه ویندوز میزبان",
        ["Start.LocalFiles"] = "فایل‌های محلی یافت‌شده",

        // Taskbar
        ["Taskbar.Start"] = "شروع",
        ["Taskbar.Search"] = "جستجو",
        ["Taskbar.QuickSettings"] = "تنظیمات سریع",
        ["Taskbar.Notifications"] = "اعلان‌ها",
        ["Taskbar.ExternalWindows"] = "پنجره‌های ویندوز میزبان",
        ["Taskbar.ShowDesktop"] = "نمایش دسکتاپ",

        // Notifications & Quick Settings
        ["QuickSettings.Theme"] = "پوسته تاریک / روشن",
        ["QuickSettings.Language"] = "زبان (فارسی / English)",
        ["QuickSettings.FullScreen"] = "تمام‌صفحه",
        ["QuickSettings.DoNotDisturb"] = "مزاحم نشوید",
        ["Notifications.Empty"] = "اعلان جدیدی وجود ندارد.",
        ["Notifications.ClearAll"] = "پاک کردن همه",

        // Apps
        ["App.FileExplorer"] = "مرورگر فایل",
        ["App.PerformanceCenter"] = "مرکز عملکرد",
        ["App.Settings"] = "تنظیمات",
        ["App.Calculator"] = "ماشین‌حساب",
        ["App.Notepad"] = "دفترچه یادداشت",
        ["App.Paint"] = "نقاشی",
        ["App.Calendar"] = "تقویم",
        ["App.Clock"] = "ساعت",
        ["App.ScreenshotTool"] = "ابزار اسکرین‌شات",
        ["App.SystemInfo"] = "اطلاعات سیستم",

        // File Explorer
        ["Files.Drives"] = "درایوها",
        ["Files.QuickAccess"] = "دسترسی سریع",
        ["Files.Recent"] = "فایل‌های اخیر",
        ["Files.Copy"] = "کپی",
        ["Files.Cut"] = "برش",
        ["Files.Paste"] = "چسباندن",
        ["Files.DeleteConfirmTitle"] = "انتقال به سطل بازیافت",
        ["Files.DeleteConfirmBody"] = "آیا مطمئن هستید که می‌خواهید «{0}» را به سطل بازیافت ویندوز منتقل کنید؟",
        ["Files.SearchPlaceholder"] = "جستجو در این پوشه...",
        ["Files.FilterPlaceholder"] = "فیلتر نام...",
        ["Files.Preview"] = "پیش‌نمایش",

        // Performance Center
        ["Perf.Cpu"] = "پردازنده (CPU)",
        ["Perf.Ram"] = "حافظه (RAM)",
        ["Perf.Disk"] = "دیسک و فضای ذخیره",
        ["Perf.Gpu"] = "کارت گرافیک (GPU)",
        ["Perf.Processes"] = "فرایندها",
        ["Perf.Startup"] = "برنامه‌های راه‌اندازی",
        ["Perf.StorageAnalyzer"] = "تحلیلگر فضای دیسک",
        ["Perf.Recommendations"] = "پیشنهادهای مبتنی بر داده",
        ["Perf.EndProcess"] = "پایان فرایند",
        ["Perf.ProtectedProcess"] = "فرایند حیاتی سیستم (محافظت‌شده)",
        ["Perf.AnalyzeFolder"] = "انتخاب پوشه برای تحلیل...",
        ["Perf.PollingRate"] = "بازه به‌روزرسانی",
        ["Perf.NoFakeScoreNotice"] = "تمام مقادیر مستقیماً از حسگرها و APIهای رسمی ویندوز خوانده می‌شوند. هیچ امتیاز ساختگی یا پاک‌سازی جعلی حافظه نمایش داده نمی‌شود.",

        // Settings
        ["Settings.System"] = "سیستم",
        ["Settings.Personalization"] = "شخصی‌سازی",
        ["Settings.Applications"] = "برنامه‌ها",
        ["Settings.Accounts"] = "حساب کاربری",
        ["Settings.TimeLanguage"] = "زمان و زبان",
        ["Settings.Privacy"] = "حریم خصوصی",
        ["Settings.Updates"] = "به‌روزرسانی‌ها",
        ["Settings.OpenWindowsSettings"] = "باز کردن در تنظیمات اصلی ویندوز",
        ["Settings.BackupDb"] = "پشتیبان‌گیری از پایگاه داده",
        ["Settings.RestoreDb"] = "بازیابی پایگاه داده",

        // Updates
        ["Update.CheckNow"] = "بررسی به‌روزرسانی",
        ["Update.NotConfigured"] = "سرور به‌روزرسانی هنوز متصل نشده است. برای بررسی آنلاین یک نشانی HTTPS معتبر وارد کنید یا از بسته به‌روزرسانی محلی استفاده نمایید.",
        ["Update.UpToDate"] = "نسخه نصب‌شده شما ({0} بیلد {1}) به‌روز است.",
        ["Update.Available"] = "نسخه جدید {0} (بیلد {1}) آماده دانلود است.",
        ["Update.InstallLocal"] = "نصب بسته به‌روزرسانی محلی (.zip)...",
        ["Update.History"] = "تاریخچه به‌روزرسانی‌ها",
        ["Update.Channel"] = "کانال انتشار",
        ["Update.FeedUrl"] = "نشانی فید HTTPS به‌روزرسانی"
    };

    private static readonly Dictionary<string, string> EnglishStrings = new(StringComparer.Ordinal)
    {
        ["Product.Name"] = "Windows 9 Performance Edition",
        ["Product.Subtitle"] = "Version 9.0.0 — Build 9000 (x64)",
        ["Common.Ok"] = "OK",
        ["Common.Cancel"] = "Cancel",
        ["Common.Save"] = "Save",
        ["Common.Delete"] = "Delete",
        ["Common.Rename"] = "Rename",
        ["Common.Refresh"] = "Refresh",
        ["Common.Search"] = "Search",
        ["Common.Close"] = "Close",
        ["Common.Open"] = "Open",
        ["Common.Add"] = "Add",
        ["Common.Browse"] = "Browse...",
        ["Common.Properties"] = "Properties",
        ["Common.Unavailable"] = "Unavailable",
        ["Common.Confirm"] = "Confirm Action",

        ["Desktop.Refresh"] = "Refresh Desktop",
        ["Desktop.NewFolder"] = "New Folder",
        ["Desktop.NewTextFile"] = "New Text File",
        ["Desktop.AlignToGrid"] = "Align Icons to Grid",
        ["Desktop.IconSize"] = "Icon Size",
        ["Desktop.IconSize.Small"] = "Small",
        ["Desktop.IconSize.Medium"] = "Medium",
        ["Desktop.IconSize.Large"] = "Large",
        ["Desktop.Personalize"] = "Personalize",
        ["Desktop.ExitFullScreen"] = "Exit Full Screen (Esc / F11)",
        ["Desktop.EnterFullScreen"] = "Full Screen",
        ["Desktop.AddShortcut"] = "Add Program Shortcut...",
        ["Desktop.OpenLocation"] = "Open File Location",

        ["Start.Title"] = "Start",
        ["Start.SearchPlaceholder"] = "Search installed apps and approved files...",
        ["Start.Pinned"] = "Pinned",
        ["Start.AllApps"] = "All Apps",
        ["Start.Recent"] = "Recent",
        ["Start.Frequent"] = "Frequent",
        ["Start.Pin"] = "Pin to Start",
        ["Start.Unpin"] = "Unpin",
        ["Start.PinTaskbar"] = "Pin to Taskbar",
        ["Start.AddApp"] = "Add App (.exe)",
        ["Start.Power"] = "Power",
        ["Start.Power.ExitApp"] = "Exit Windows 9",
        ["Start.Power.RestartApp"] = "Restart Windows 9 Environment",
        ["Start.Power.ExitFullScreen"] = "Exit Full Screen",
        ["Start.Power.WindowsSettings"] = "Host Windows Power Settings",
        ["Start.LocalFiles"] = "Local Files",

        ["Taskbar.Start"] = "Start",
        ["Taskbar.Search"] = "Search",
        ["Taskbar.QuickSettings"] = "Quick Settings",
        ["Taskbar.Notifications"] = "Notifications",
        ["Taskbar.ExternalWindows"] = "Host Windows Apps",
        ["Taskbar.ShowDesktop"] = "Show Desktop",

        ["QuickSettings.Theme"] = "Dark / Light Theme",
        ["QuickSettings.Language"] = "Language (Persian / English)",
        ["QuickSettings.FullScreen"] = "Full Screen",
        ["QuickSettings.DoNotDisturb"] = "Do Not Disturb",
        ["Notifications.Empty"] = "No new notifications.",
        ["Notifications.ClearAll"] = "Clear All",

        ["App.FileExplorer"] = "File Explorer",
        ["App.PerformanceCenter"] = "Performance Center",
        ["App.Settings"] = "Settings",
        ["App.Calculator"] = "Calculator",
        ["App.Notepad"] = "Notepad",
        ["App.Paint"] = "Paint",
        ["App.Calendar"] = "Calendar",
        ["App.Clock"] = "Clock",
        ["App.ScreenshotTool"] = "Screenshot Tool",
        ["App.SystemInfo"] = "System Information",

        ["Files.Drives"] = "Drives",
        ["Files.QuickAccess"] = "Quick Access",
        ["Files.Recent"] = "Recent Files",
        ["Files.Copy"] = "Copy",
        ["Files.Cut"] = "Cut",
        ["Files.Paste"] = "Paste",
        ["Files.DeleteConfirmTitle"] = "Move to Recycle Bin",
        ["Files.DeleteConfirmBody"] = "Are you sure you want to move '{0}' to the Windows Recycle Bin?",
        ["Files.SearchPlaceholder"] = "Search in this folder...",
        ["Files.FilterPlaceholder"] = "Filter by name...",
        ["Files.Preview"] = "Preview",

        ["Perf.Cpu"] = "CPU",
        ["Perf.Ram"] = "Memory (RAM)",
        ["Perf.Disk"] = "Disk & Storage",
        ["Perf.Gpu"] = "GPU",
        ["Perf.Processes"] = "Processes",
        ["Perf.Startup"] = "Startup Manager",
        ["Perf.StorageAnalyzer"] = "Storage Analyzer",
        ["Perf.Recommendations"] = "Recommendations",
        ["Perf.EndProcess"] = "End Process",
        ["Perf.ProtectedProcess"] = "Protected Windows System Process",
        ["Perf.AnalyzeFolder"] = "Select Folder to Analyze...",
        ["Perf.PollingRate"] = "Refresh Interval",
        ["Perf.NoFakeScoreNotice"] = "All metrics come directly from genuine Windows APIs. Unavailable hardware sensors are reported honestly without synthetic scores or fake RAM cleaners.",

        ["Settings.System"] = "System",
        ["Settings.Personalization"] = "Personalization",
        ["Settings.Applications"] = "Applications",
        ["Settings.Accounts"] = "Accounts",
        ["Settings.TimeLanguage"] = "Time & Language",
        ["Settings.Privacy"] = "Privacy",
        ["Settings.Updates"] = "Updates",
        ["Settings.OpenWindowsSettings"] = "Open in Host Windows Settings",
        ["Settings.BackupDb"] = "Backup Database",
        ["Settings.RestoreDb"] = "Restore Database",

        ["Update.CheckNow"] = "Check for Updates",
        ["Update.NotConfigured"] = "Update server has not been connected yet. Configure a valid HTTPS manifest URL or install a local update package for offline testing.",
        ["Update.UpToDate"] = "Your installed version ({0} Build {1}) is up to date.",
        ["Update.Available"] = "Version {0} (Build {1}) is available to download.",
        ["Update.InstallLocal"] = "Install Local Update Package (.zip)...",
        ["Update.History"] = "Update History",
        ["Update.Channel"] = "Release Channel",
        ["Update.FeedUrl"] = "HTTPS Update Feed URL"
    };
}
