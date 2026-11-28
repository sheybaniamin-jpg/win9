using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Services.Personalization;

public sealed class PersonalizationService : IPersonalizationService
{
    private static readonly string[] BuiltInWallpaperFiles =
    [
        "win9-horizon-dark.png",
        "win9-horizon-light.png",
        "win9-slate-minimal.png"
    ];

    private readonly ISettingsService _settings;
    private readonly ILocalizationService _localization;

    public PersonalizationService(ISettingsService settings, ILocalizationService localization)
    {
        _settings = settings;
        _localization = localization;
    }

    public IReadOnlyList<string> GetBuiltInWallpapers() => BuiltInWallpaperFiles;

    public string ResolveWallpaperFullPath(string wallpaperSetting)
    {
        if (!string.IsNullOrWhiteSpace(wallpaperSetting) && Path.IsPathRooted(wallpaperSetting) && File.Exists(wallpaperSetting))
        {
            return wallpaperSetting;
        }

        var fileName = string.IsNullOrWhiteSpace(wallpaperSetting)
            ? (_settings.Current.Theme == ThemeMode.Dark ? "win9-horizon-dark.png" : "win9-horizon-light.png")
            : wallpaperSetting;

        var candidate = Path.Combine(AppContext.BaseDirectory, "Assets", "Wallpapers", fileName);
        if (File.Exists(candidate))
        {
            return candidate;
        }

        return Path.Combine(AppContext.BaseDirectory, "Assets", "Wallpapers", "win9-horizon-dark.png");
    }

    public async Task ApplyThemeAsync(ThemeMode theme, CancellationToken cancellationToken = default)
    {
        var prefs = _settings.Current;
        prefs.Theme = theme;

        // Swap built-in horizon dark/light wallpaper automatically if user hasn't picked a custom image
        if (prefs.WallpaperPath is "win9-horizon-dark.png" or "win9-horizon-light.png")
        {
            prefs.WallpaperPath = theme == ThemeMode.Dark ? "win9-horizon-dark.png" : "win9-horizon-light.png";
        }

        await _settings.SavePreferencesAsync(prefs, cancellationToken).ConfigureAwait(false);
    }

    public async Task ApplyLanguageAsync(LanguageCode language, CancellationToken cancellationToken = default)
    {
        _localization.SetLanguage(language);
        var prefs = _settings.Current;
        prefs.Language = language;
        await _settings.SavePreferencesAsync(prefs, cancellationToken).ConfigureAwait(false);
    }

    public async Task ApplyAccentColorAsync(string hexColor, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(hexColor) || !hexColor.StartsWith('#') || (hexColor.Length != 7 && hexColor.Length != 9))
        {
            return;
        }

        var prefs = _settings.Current;
        prefs.AccentColorHex = hexColor;
        await _settings.SavePreferencesAsync(prefs, cancellationToken).ConfigureAwait(false);
    }

    public async Task ApplyWallpaperAsync(string wallpaperPathOrName, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(wallpaperPathOrName))
        {
            return;
        }

        var prefs = _settings.Current;
        prefs.WallpaperPath = wallpaperPathOrName;
        await _settings.SavePreferencesAsync(prefs, cancellationToken).ConfigureAwait(false);
    }
}
