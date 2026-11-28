using Windows9.Core.Models;

namespace Windows9.Core.Interfaces;

public interface ILocalizationService
{
    LanguageCode CurrentLanguage { get; }
    bool IsRightToLeft { get; }
    string CultureName { get; }
    event EventHandler<LanguageCode>? LanguageChanged;

    void SetLanguage(LanguageCode language);
    string Get(string key);
    string Format(string key, params object[] args);
}
