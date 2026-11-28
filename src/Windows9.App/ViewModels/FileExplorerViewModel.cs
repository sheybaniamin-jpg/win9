using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.ViewModels;

public sealed class FileExplorerViewModel : ObservableObject
{
    private readonly IFileManagerService _fileManager;
    private readonly ISettingsService _settings;

    private readonly Stack<string> _backStack = new();
    private readonly Stack<string> _forwardStack = new();

    private string _currentPath = string.Empty;
    private string _filterText = string.Empty;
    private string _searchQuery = string.Empty;
    private string _statusMessage = string.Empty;
    private bool _isLoading;
    private FileSortField _sortField = FileSortField.Name;
    private bool _sortAscending = true;
    private FileSystemItem? _selectedItem;
    private string _textPreview = string.Empty;

    public FileExplorerViewModel(IFileManagerService fileManager, ISettingsService settings)
    {
        _fileManager = fileManager;
        _settings = settings;
    }

    public ObservableCollection<DriveVolumeInfo> Drives { get; } = [];
    public ObservableCollection<FileSystemItem> Items { get; } = [];
    public ObservableCollection<string> Breadcrumbs { get; } = [];
    public ObservableCollection<string> RecentFiles { get; } = [];

    public string CurrentPath
    {
        get => _currentPath;
        set => SetProperty(ref _currentPath, value);
    }

    public string FilterText
    {
        get => _filterText;
        set => SetProperty(ref _filterText, value);
    }

    public string SearchQuery
    {
        get => _searchQuery;
        set => SetProperty(ref _searchQuery, value);
    }

    public string StatusMessage
    {
        get => _statusMessage;
        set => SetProperty(ref _statusMessage, value);
    }

    public bool IsLoading
    {
        get => _isLoading;
        set => SetProperty(ref _isLoading, value);
    }

    public FileSortField SortField
    {
        get => _sortField;
        set => SetProperty(ref _sortField, value);
    }

    public bool SortAscending
    {
        get => _sortAscending;
        set => SetProperty(ref _sortAscending, value);
    }

    public FileSystemItem? SelectedItem
    {
        get => _selectedItem;
        set => SetProperty(ref _selectedItem, value);
    }

    public string TextPreview
    {
        get => _textPreview;
        set => SetProperty(ref _textPreview, value);
    }

    public bool CanGoBack => _backStack.Count > 0;
    public bool CanGoForward => _forwardStack.Count > 0;
    public bool HasClipboardItems => _fileManager.Clipboard.HasItems;

    public async Task InitializeAsync(string? initialPath = null)
    {
        await RefreshDrivesAsync();
        await RefreshRecentFilesAsync();

        var startPath = !string.IsNullOrWhiteSpace(initialPath) && Directory.Exists(initialPath)
            ? initialPath
            : Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);

        if (!Directory.Exists(startPath) && Drives.Count > 0)
        {
            startPath = Drives[0].RootPath;
        }

        await NavigateToAsync(startPath, recordHistory: false);
    }

    public async Task RefreshDrivesAsync()
    {
        var drives = await _fileManager.GetDrivesAsync();
        Drives.Clear();
        foreach (var d in drives) Drives.Add(d);
    }

    public async Task RefreshRecentFilesAsync()
    {
        var recents = await _settings.LoadRecentFilesAsync(20);
        RecentFiles.Clear();
        foreach (var path in recents.Where(File.Exists)) RecentFiles.Add(path);
    }

    public async Task NavigateToAsync(string path, bool recordHistory = true)
    {
        if (string.IsNullOrWhiteSpace(path) || !Directory.Exists(path))
        {
            StatusMessage = $"Folder not found: {path}";
            return;
        }

        if (recordHistory && !string.IsNullOrWhiteSpace(CurrentPath) &&
            !string.Equals(CurrentPath, path, StringComparison.OrdinalIgnoreCase))
        {
            _backStack.Push(CurrentPath);
            _forwardStack.Clear();
        }

        CurrentPath = System.IO.Path.GetFullPath(path);
        UpdateBreadcrumbs(CurrentPath);
        OnPropertyChanged(nameof(CanGoBack));
        OnPropertyChanged(nameof(CanGoForward));
        await ReloadCurrentDirectoryAsync();
    }

    public async Task ReloadCurrentDirectoryAsync()
    {
        if (string.IsNullOrWhiteSpace(CurrentPath)) return;
        IsLoading = true;
        try
        {
            var items = await _fileManager.BrowseAsync(CurrentPath, SortField, SortAscending, FilterText);
            Items.Clear();
            foreach (var item in items) Items.Add(item);
            StatusMessage = $"{Items.Count} items";
        }
        finally
        {
            IsLoading = false;
        }
    }

    public async Task GoBackAsync()
    {
        if (_backStack.Count == 0) return;
        _forwardStack.Push(CurrentPath);
        var prev = _backStack.Pop();
        await NavigateToAsync(prev, recordHistory: false);
    }

    public async Task GoForwardAsync()
    {
        if (_forwardStack.Count == 0) return;
        _backStack.Push(CurrentPath);
        var next = _forwardStack.Pop();
        await NavigateToAsync(next, recordHistory: false);
    }

    public async Task GoUpAsync()
    {
        if (string.IsNullOrWhiteSpace(CurrentPath)) return;
        var parent = Directory.GetParent(CurrentPath);
        if (parent is not null)
        {
            await NavigateToAsync(parent.FullName);
        }
    }

    public async Task SearchInCurrentFolderAsync(string query)
    {
        SearchQuery = query;
        if (string.IsNullOrWhiteSpace(query))
        {
            await ReloadCurrentDirectoryAsync();
            return;
        }

        IsLoading = true;
        try
        {
            var hits = await _fileManager.SearchAsync(CurrentPath, query, 250);
            Items.Clear();
            foreach (var item in hits) Items.Add(item);
            StatusMessage = $"Search '{query}': {Items.Count} matches";
        }
        finally
        {
            IsLoading = false;
        }
    }

    public async Task<FileOperationResult> CreateFolderAsync(string name)
    {
        var res = await _fileManager.CreateFolderAsync(CurrentPath, name);
        StatusMessage = res.Message;
        if (res.Success) await ReloadCurrentDirectoryAsync();
        return res;
    }

    public async Task<FileOperationResult> CreateTextFileAsync(string name)
    {
        var res = await _fileManager.CreateTextFileAsync(CurrentPath, name);
        StatusMessage = res.Message;
        if (res.Success) await ReloadCurrentDirectoryAsync();
        return res;
    }

    public async Task<FileOperationResult> RenameSelectedAsync(string newName)
    {
        if (SelectedItem is null) return FileOperationResult.Fail("No item selected.");
        var res = await _fileManager.RenameAsync(SelectedItem.FullPath, newName);
        StatusMessage = res.Message;
        if (res.Success) await ReloadCurrentDirectoryAsync();
        return res;
    }

    public void CopyPaths(IEnumerable<string> paths)
    {
        _fileManager.SetClipboardCopy(paths);
        OnPropertyChanged(nameof(HasClipboardItems));
        StatusMessage = $"Copied {_fileManager.Clipboard.Paths.Count} item(s).";
    }

    public void CutPaths(IEnumerable<string> paths)
    {
        _fileManager.SetClipboardCut(paths);
        OnPropertyChanged(nameof(HasClipboardItems));
        StatusMessage = $"Cut {_fileManager.Clipboard.Paths.Count} item(s).";
    }

    public async Task PasteHereAsync()
    {
        var results = await _fileManager.PasteAsync(CurrentPath);
        OnPropertyChanged(nameof(HasClipboardItems));
        var ok = results.Count(r => r.Success);
        var fail = results.Count - ok;
        StatusMessage = fail == 0
            ? $"Pasted {ok} item(s)."
            : $"Pasted {ok} item(s), {fail} failed: {results.First(r => !r.Success).Message}";
        await ReloadCurrentDirectoryAsync();
    }

    public async Task<FileOperationResult> DeletePathToRecycleBinAsync(string path)
    {
        var res = await _fileManager.DeleteToRecycleBinAsync(path);
        StatusMessage = res.Message;
        if (res.Success) await ReloadCurrentDirectoryAsync();
        return res;
    }

    public async Task OpenItemAsync(FileSystemItem item)
    {
        if (item.IsDirectory)
        {
            await NavigateToAsync(item.FullPath);
            return;
        }

        var res = await _fileManager.OpenFileAsync(item.FullPath);
        StatusMessage = res.Message;
        await RefreshRecentFilesAsync();
    }

    public Task<FilePropertiesInfo?> GetPropertiesAsync(string path) =>
        _fileManager.GetPropertiesAsync(path);

    public async Task LoadPreviewAsync(FileSystemItem? item)
    {
        if (item is null || item.IsDirectory || !File.Exists(item.FullPath))
        {
            TextPreview = string.Empty;
            return;
        }

        var ext = item.Extension.ToLowerInvariant();
        if (ext is ".txt" or ".md" or ".json" or ".xml" or ".csv" or ".log" or ".cs" or ".xaml" or ".ini" or ".ps1")
        {
            try
            {
                using var reader = new StreamReader(item.FullPath);
                var buffer = new char[4096];
                var read = await reader.ReadBlockAsync(buffer, 0, buffer.Length);
                TextPreview = new string(buffer, 0, read);
            }
            catch (Exception ex)
            {
                TextPreview = $"Preview unavailable: {ex.Message}";
            }
        }
        else
        {
            TextPreview = string.Empty;
        }
    }

    private void UpdateBreadcrumbs(string fullPath)
    {
        Breadcrumbs.Clear();
        var root = System.IO.Path.GetPathRoot(fullPath);
        if (!string.IsNullOrEmpty(root))
        {
            Breadcrumbs.Add(root);
            var rest = fullPath[root.Length..];
            var acc = root;
            foreach (var seg in rest.Split(System.IO.Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries))
            {
                acc = System.IO.Path.Combine(acc, seg);
                Breadcrumbs.Add(acc);
            }
        }
    }
}
