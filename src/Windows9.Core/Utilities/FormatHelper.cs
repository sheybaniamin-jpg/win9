using System.Globalization;

namespace Windows9.Core.Utilities;

public static class FormatHelper
{
    private static readonly string[] SizeUnits = ["B", "KB", "MB", "GB", "TB", "PB"];

    public static string FormatBytes(long bytes)
    {
        if (bytes < 0) return "0 B";
        double value = bytes;
        var unitIndex = 0;
        while (value >= 1024.0 && unitIndex < SizeUnits.Length - 1)
        {
            value /= 1024.0;
            unitIndex++;
        }

        return unitIndex == 0
            ? $"{bytes} B"
            : $"{value.ToString("0.##", CultureInfo.InvariantCulture)} {SizeUnits[unitIndex]}";
    }

    public static string FormatBytesPerSecond(double? bytesPerSecond)
    {
        if (bytesPerSecond is null || double.IsNaN(bytesPerSecond.Value) || bytesPerSecond.Value < 0)
        {
            return "—";
        }

        return $"{FormatBytes((long)bytesPerSecond.Value)}/s";
    }

    public static string FormatFrequencyMHz(double? mhz)
    {
        if (mhz is null || mhz.Value <= 0)
        {
            return "—";
        }

        return mhz.Value >= 1000
            ? $"{(mhz.Value / 1000.0).ToString("0.00", CultureInfo.InvariantCulture)} GHz"
            : $"{mhz.Value.ToString("0", CultureInfo.InvariantCulture)} MHz";
    }

    public static string FormatUptime(TimeSpan uptime)
    {
        return $"{(int)uptime.TotalDays}d {uptime.Hours:00}:{uptime.Minutes:00}:{uptime.Seconds:00}";
    }

    public static string FormatPersianDate(DateTime dateTime)
    {
        var pc = new PersianCalendar();
        var year = pc.GetYear(dateTime);
        var month = pc.GetMonth(dateTime);
        var day = pc.GetDayOfMonth(dateTime);
        string[] months =
        [
            "", "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
            "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"
        ];
        return $"{day} {months[month]} {year}";
    }
}
