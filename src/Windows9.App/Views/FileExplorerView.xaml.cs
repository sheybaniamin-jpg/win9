using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media.Imaging;
using Windows.System;
using Windows9.App.Helpers;
using Windows9.App.ViewModels;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views;

public sealed partial class FileExplorerView : UserControl
{
    public FileExplorerViewModel ViewModel { get; }

    public FileExplorerView(string? initialPath = null)
    {
        InitializeComponent();
        ViewModel = App.Services.GetRequiredService<FileExplorerViewModel>();
        DrivesList.ItemsSource = ViewModel.Drives;
        FilesListView.ItemsSource = ViewModel.Items;
        RecentFilesList.ItemsSource = ViewModel.RecentFiles;

        ViewModel.PropertyChanged += (_, args) =>
        {
            if (args.PropertyName == nameof(ViewModel.CurrentPath))
            {
                AddressBox.Text = ViewModel.CurrentPath;
                RebuildBreadcrumbs();
            }
            else if (args.PropertyName == nameof(ViewModel.StatusMessage))
            {
                StatusText.Text = ViewModel.StatusMessage;
            }
            else if (args.PropertyName is nameof(ViewModel.CanGoBack) or nameof(ViewModel.CanGoForward))
            {
                BtnBack.IsEnabled = ViewModel.CanGoBack;
                BtnForward.IsEnabled = ViewModel.CanGoForward;
            }
        };

        Loaded += async (_, _) => await ViewModel.InitializeAsync(initialPath);
    }

    private void RebuildBreadcrumbs()
    {
        BreadcrumbPanel.Children.Clear();
        foreach (var path in ViewModel.Breadcrumbs)
        {
            var label = System.IO.Path.GetFileName(path.TrimEnd('\\'));
            if (string.IsNullOrEmpty(label)) label = path;
            var btn = new Button
            {
                Content = label,
                Padding = new Thickness(8, 3, 8, 3),
                FontSize = 11
            };
            var captured = path;
            btn.Click += async (_, _) => await ViewModel.NavigateToAsync(captured);
            BreadcrumbPanel.Children.Add(btn);
        }
    }

    private List<string> GetSelectedPaths()
    {
        return FilesListView.SelectedItems
            .OfType<FileSystemItem>()
            .Select(i => i.FullPath)
            .ToList();
    }

    private async void OnBackClick(object sender, RoutedEventArgs e) => await ViewModel.GoBackAsync();
    private async void OnForwardClick(object sender, RoutedEventArgs e) => await ViewModel.GoForwardAsync();
    private async void OnUpClick(object sender, RoutedEventArgs e) => await ViewModel.GoUpAsync();
    private async void OnRefreshClick(object sender, RoutedEventArgs e)
    {
        await ViewModel.RefreshDrivesAsync();
        await ViewModel.ReloadCurrentDirectoryAsync();
    }

    private async void OnAddressKeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Enter)
        {
            await ViewModel.NavigateToAsync(AddressBox.Text.Trim());
        }
    }

    private async void OnSearchKeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Enter)
        {
            await ViewModel.SearchInCurrentFolderAsync(SearchBox.Text);
        }
    }

    private async void OnFilterChanged(object sender, TextChangedEventArgs e)
    {
        ViewModel.FilterText = FilterBox.Text;
        await ViewModel.ReloadCurrentDirectoryAsync();
    }

    private async void OnSortChanged(object sender, SelectionChangedEventArgs e)
    {
        if (SortCombo.SelectedItem is ComboBoxItem item && Enum.TryParse<FileSortField>(item.Tag as string, out var field))
        {
            ViewModel.SortField = field;
            await ViewModel.ReloadCurrentDirectoryAsync();
        }
    }

    private async void OnPickFolderClick(object sender, RoutedEventArgs e)
    {
        var folder = await WindowDialogHelper.PickFolderAsync();
        if (!string.IsNullOrWhiteSpace(folder))
        {
            await ViewModel.NavigateToAsync(folder);
        }
    }

    private async void OnQuickAccessClick(object sender, RoutedEventArgs e)
    {
        if (sender is not Button btn) return;
        var target = (btn.Tag as string) switch
        {
            "Desktop" => Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
            "Documents" => Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
            "Pictures" => Environment.GetFolderPath(Environment.SpecialFolder.MyPictures),
            "Downloads" => System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"),
            _ => Environment.GetFolderPath(Environment.SpecialFolder.UserProfile)
        };
        if (Directory.Exists(target))
        {
            await ViewModel.NavigateToAsync(target);
        }
    }

    private async void OnDriveClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is DriveVolumeInfo drive && drive.IsReady)
        {
            await ViewModel.NavigateToAsync(drive.RootPath);
        }
    }

    private async void OnRecentFileClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is string path && File.Exists(path))
        {
            await ViewModel.OpenItemAsync(new FileSystemItem { FullPath = path, Name = System.IO.Path.GetFileName(path), IsDirectory = false });
        }
    }

    private async void OnFileSelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        var item = FilesListView.SelectedItem as FileSystemItem;
        ViewModel.SelectedItem = item;
        PreviewImage.Visibility = Visibility.Collapsed;
        PreviewTextBox.Visibility = Visibility.Collapsed;

        if (item is null)
        {
            PreviewNameText.Text = string.Empty;
            PreviewMetaText.Text = string.Empty;
            return;
        }

        PreviewNameText.Text = item.Name;
        PreviewMetaText.Text = $"{item.TypeDescription}\nSize: {(item.IsDirectory ? "Folder" : FormatHelper.FormatBytes(item.SizeBytes))}\nModified: {item.LastModifiedUtc.ToLocalTime():yyyy-MM-dd HH:mm}";

        if (!item.IsDirectory)
        {
            var ext = item.Extension.ToLowerInvariant();
            if (ext is ".png" or ".jpg" or ".jpeg" or ".bmp" or ".gif" or ".webp" && File.Exists(item.FullPath))
            {
                try
                {
                    PreviewImage.Source = new BitmapImage(new Uri(item.FullPath));
                    PreviewImage.Visibility = Visibility.Visible;
                }
                catch { }
            }
            else
            {
                await ViewModel.LoadPreviewAsync(item);
                if (!string.IsNullOrEmpty(ViewModel.TextPreview))
                {
                    PreviewTextBox.Text = ViewModel.TextPreview;
                    PreviewTextBox.Visibility = Visibility.Visible;
                }
            }
        }
    }

    private async void OnFileDoubleTapped(object sender, DoubleTappedRoutedEventArgs e)
    {
        if (FilesListView.SelectedItem is FileSystemItem item)
        {
            await ViewModel.OpenItemAsync(item);
        }
    }

    private async void OnNewFolderClick(object sender, RoutedEventArgs e)
    {
        var name = await WindowDialogHelper.PromptTextAsync(XamlRoot, "New Folder", "Folder name:", "New Folder");
        if (!string.IsNullOrWhiteSpace(name))
        {
            await ViewModel.CreateFolderAsync(name);
        }
    }

    private async void OnNewFileClick(object sender, RoutedEventArgs e)
    {
        var name = await WindowDialogHelper.PromptTextAsync(XamlRoot, "New Text File", "File name:", "New Document.txt");
        if (!string.IsNullOrWhiteSpace(name))
        {
            await ViewModel.CreateTextFileAsync(name);
        }
    }

    private async void OnRenameClick(object sender, RoutedEventArgs e)
    {
        if (ViewModel.SelectedItem is null) return;
        var next = await WindowDialogHelper.PromptTextAsync(XamlRoot, "Rename", "New name:", ViewModel.SelectedItem.Name);
        if (!string.IsNullOrWhiteSpace(next))
        {
            await ViewModel.RenameSelectedAsync(next);
        }
    }

    private void OnCopyClick(object sender, RoutedEventArgs e)
    {
        var paths = GetSelectedPaths();
        if (paths.Count > 0) ViewModel.CopyPaths(paths);
    }

    private void OnCutClick(object sender, RoutedEventArgs e)
    {
        var paths = GetSelectedPaths();
        if (paths.Count > 0) ViewModel.CutPaths(paths);
    }

    private async void OnPasteClick(object sender, RoutedEventArgs e) => await ViewModel.PasteHereAsync();

    private async void OnMoveToClick(object sender, RoutedEventArgs e)
    {
        var paths = GetSelectedPaths();
        if (paths.Count == 0) return;

        var dest = await WindowDialogHelper.PickFolderAsync();
        if (string.IsNullOrWhiteSpace(dest)) return;

        ViewModel.CutPaths(paths);
        await ViewModel.NavigateToAsync(dest);
        await ViewModel.PasteHereAsync();
    }

    private async void OnDeleteClick(object sender, RoutedEventArgs e)
    {
        var paths = GetSelectedPaths();
        if (paths.Count == 0) return;

        var label = paths.Count == 1 ? System.IO.Path.GetFileName(paths[0]) : $"{paths.Count} selected items";
        var confirmed = await WindowDialogHelper.ConfirmAsync(
            XamlRoot,
            "Move to Recycle Bin",
            $"Are you sure you want to move '{label}' to the Windows Recycle Bin?",
            "Move to Recycle Bin",
            "Cancel");

        if (!confirmed) return;

        foreach (var path in paths)
        {
            await ViewModel.DeletePathToRecycleBinAsync(path);
        }
    }

    private async void OnPropertiesClick(object sender, RoutedEventArgs e)
    {
        var targetPath = ViewModel.SelectedItem?.FullPath ?? ViewModel.CurrentPath;
        var props = await ViewModel.GetPropertiesAsync(targetPath);
        if (props is null) return;

        var details =
            $"Name: {props.Name}\n" +
            $"Type: {props.TypeDescription}\n" +
            $"Location: {props.FullPath}\n" +
            $"Size: {FormatHelper.FormatBytes(props.SizeBytes)}\n" +
            (props.IsDirectory ? $"Contains: {props.FileCount:N0} files, {props.SubfolderCount:N0} folders\n" : string.Empty) +
            $"Created: {props.CreatedUtc.ToLocalTime():yyyy-MM-dd HH:mm:ss}\n" +
            $"Modified: {props.LastModifiedUtc.ToLocalTime():yyyy-MM-dd HH:mm:ss}\n" +
            $"Read-Only: {props.IsReadOnly} | Hidden: {props.IsHidden}";

        await WindowDialogHelper.ShowInfoAsync(XamlRoot, $"{props.Name} — Properties", details);
    }
}
