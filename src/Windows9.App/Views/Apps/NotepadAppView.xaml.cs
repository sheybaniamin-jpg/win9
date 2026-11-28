using System.Text;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows9.App.Helpers;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;

namespace Windows9.App.Views.Apps;

public sealed partial class NotepadAppView : UserControl
{
    private readonly ISettingsService _settings;
    private readonly DispatcherTimer _autosaveTimer = new();
    private string? _currentFilePath;
    private bool _isDirty;
    private int _lastFindIndex;

    public NotepadAppView(string? initialFilePath = null)
    {
        InitializeComponent();
        _settings = App.Services.GetRequiredService<ISettingsService>();

        _autosaveTimer.Interval = TimeSpan.FromSeconds(15);
        _autosaveTimer.Tick += async (_, _) => await AutosaveAsync();
        Loaded += async (_, _) =>
        {
            if (!string.IsNullOrWhiteSpace(initialFilePath) && File.Exists(initialFilePath))
            {
                await LoadFileAsync(initialFilePath);
            }
            UpdateStats();
            _autosaveTimer.Start();
        };
        Unloaded += (_, _) => _autosaveTimer.Stop();
    }

    private async Task LoadFileAsync(string path)
    {
        EditorTextBox.Text = await File.ReadAllTextAsync(path, Encoding.UTF8);
        _currentFilePath = path;
        _isDirty = false;
        await _settings.RecordRecentFileAsync(path);
        UpdateStats();
    }

    private void OnNewClick(object sender, RoutedEventArgs e)
    {
        EditorTextBox.Text = string.Empty;
        _currentFilePath = null;
        _isDirty = false;
        UpdateStats();
    }

    private async void OnOpenClick(object sender, RoutedEventArgs e)
    {
        var path = await WindowDialogHelper.PickOpenFileAsync(".txt", ".md", ".json", ".xml", ".csv", ".log", ".cs", "*");
        if (!string.IsNullOrWhiteSpace(path))
        {
            await LoadFileAsync(path);
        }
    }

    private async void OnSaveClick(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrWhiteSpace(_currentFilePath))
        {
            await SaveAsAsync();
            return;
        }

        await File.WriteAllTextAsync(_currentFilePath, EditorTextBox.Text, Encoding.UTF8);
        _isDirty = false;
        UpdateStats();
    }

    private async void OnSaveAsClick(object sender, RoutedEventArgs e) => await SaveAsAsync();

    private async Task SaveAsAsync()
    {
        var suggested = string.IsNullOrWhiteSpace(_currentFilePath) ? "Untitled" : System.IO.Path.GetFileNameWithoutExtension(_currentFilePath);
        var path = await WindowDialogHelper.PickSaveFileAsync(suggested, "Text Document", ".txt", ".md", ".json");
        if (string.IsNullOrWhiteSpace(path)) return;

        await File.WriteAllTextAsync(path, EditorTextBox.Text, Encoding.UTF8);
        _currentFilePath = path;
        _isDirty = false;
        await _settings.RecordRecentFileAsync(path);
        UpdateStats();
    }

    private void OnUndoClick(object sender, RoutedEventArgs e) { if (EditorTextBox.CanUndo) EditorTextBox.Undo(); }
    private void OnRedoClick(object sender, RoutedEventArgs e) { if (EditorTextBox.CanRedo) EditorTextBox.Redo(); }

    private void OnToggleFindBar(object sender, RoutedEventArgs e)
    {
        FindReplaceBar.Visibility = FindBarToggle.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
    }

    private void OnFindNextClick(object sender, RoutedEventArgs e)
    {
        var term = FindBox.Text;
        if (string.IsNullOrEmpty(term)) return;

        var content = EditorTextBox.Text;
        var idx = content.IndexOf(term, _lastFindIndex, StringComparison.CurrentCultureIgnoreCase);
        if (idx < 0 && _lastFindIndex > 0)
        {
            idx = content.IndexOf(term, 0, StringComparison.CurrentCultureIgnoreCase);
        }

        if (idx >= 0)
        {
            EditorTextBox.Focus(FocusState.Programmatic);
            EditorTextBox.Select(idx, term.Length);
            _lastFindIndex = idx + term.Length;
        }
    }

    private void OnReplaceAllClick(object sender, RoutedEventArgs e)
    {
        if (string.IsNullOrEmpty(FindBox.Text)) return;
        EditorTextBox.Text = EditorTextBox.Text.Replace(FindBox.Text, ReplaceBox.Text ?? string.Empty, StringComparison.CurrentCultureIgnoreCase);
        _isDirty = true;
        UpdateStats();
    }

    private void OnEditorTextChanged(object sender, TextChangedEventArgs e)
    {
        _isDirty = true;
        UpdateStats();
    }

    private async Task AutosaveAsync()
    {
        if (!_isDirty || string.IsNullOrEmpty(EditorTextBox.Text)) return;
        try
        {
            Directory.CreateDirectory(ProductInfo.AutosaveDirectory);
            var autosaveFile = System.IO.Path.Combine(ProductInfo.AutosaveDirectory, "notepad-autosave.txt");
            await File.WriteAllTextAsync(autosaveFile, EditorTextBox.Text, Encoding.UTF8);
        }
        catch { }
    }

    private void UpdateStats()
    {
        var text = EditorTextBox.Text ?? string.Empty;
        var words = text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        var lines = string.IsNullOrEmpty(text) ? 1 : text.Split('\n').Length;
        FilePathText.Text = $"{(_currentFilePath ?? "Untitled")}{(_isDirty ? " *" : "")}";
        StatsText.Text = $"Words: {words:N0}  |  Lines: {lines:N0}  |  Chars: {text.Length:N0}";
    }
}
