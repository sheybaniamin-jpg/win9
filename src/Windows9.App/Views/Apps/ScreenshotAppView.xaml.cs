using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media.Imaging;
using Windows.ApplicationModel.DataTransfer;
using Windows.Storage.Streams;
using Windows9.App.Helpers;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.App.Views.Apps;

public sealed partial class ScreenshotAppView : UserControl
{
    private readonly IWindowInteropPlatform _windowInterop;
    private byte[]? _latestPngBytes;

    public ScreenshotAppView()
    {
        InitializeComponent();
        _windowInterop = App.Services.GetRequiredService<IWindowInteropPlatform>();
        Loaded += (_, _) => RefreshWindowList();
    }

    private void RefreshWindowList()
    {
        var list = _windowInterop.GetExternalTopLevelWindows(nint.Zero);
        WindowsCombo.ItemsSource = list;
        if (list.Count > 0) WindowsCombo.SelectedIndex = 0;
    }

    private void OnRefreshWindowsClick(object sender, RoutedEventArgs e) => RefreshWindowList();

    private async void OnCaptureFullScreenClick(object sender, RoutedEventArgs e)
    {
        var bytes = await _windowInterop.CaptureFullScreenPngAsync();
        await DisplayCaptureAsync(bytes, "Full screen captured.");
    }

    private async void OnCaptureRegionClick(object sender, RoutedEventArgs e)
    {
        var x = int.TryParse(RegionXBox.Text, out var rx) ? rx : 0;
        var y = int.TryParse(RegionYBox.Text, out var ry) ? ry : 0;
        var w = int.TryParse(RegionWBox.Text, out var rw) ? Math.Max(16, rw) : 800;
        var h = int.TryParse(RegionHBox.Text, out var rh) ? Math.Max(16, rh) : 500;
        var bytes = await _windowInterop.CaptureScreenRegionPngAsync(x, y, w, h);
        await DisplayCaptureAsync(bytes, $"Region ({x}, {y}, {w}x{h}) captured.");
    }

    private async void OnCaptureWindowClick(object sender, RoutedEventArgs e)
    {
        if (WindowsCombo.SelectedItem is not ExternalWindowInfo win)
        {
            StatusText.Text = "Select a target window first.";
            return;
        }

        var bytes = await _windowInterop.CaptureWindowPngAsync(win.Handle);
        await DisplayCaptureAsync(bytes, $"Captured window: {win.Title}");
    }

    private async Task DisplayCaptureAsync(byte[]? pngBytes, string successMsg)
    {
        if (pngBytes is null || pngBytes.Length == 0)
        {
            StatusText.Text = "Capture failed on this display/window.";
            return;
        }

        _latestPngBytes = pngBytes;
        BtnSavePng.IsEnabled = true;
        BtnCopyClipboard.IsEnabled = true;

        using var mem = new InMemoryRandomAccessStream();
        using (var writer = new DataWriter(mem.GetOutputStreamAt(0)))
        {
            writer.WriteBytes(pngBytes);
            await writer.StoreAsync();
        }
        mem.Seek(0);
        var bmp = new BitmapImage();
        await bmp.SetSourceAsync(mem);
        CapturedPreviewImage.Source = bmp;
        StatusText.Text = $"{successMsg} ({pngBytes.Length:N0} bytes PNG)";
    }

    private async void OnSavePngClick(object sender, RoutedEventArgs e)
    {
        if (_latestPngBytes is null) return;
        var path = await WindowDialogHelper.PickSaveFileAsync($"Screenshot-{DateTime.Now:yyyyMMdd-HHmmss}", "PNG Image", ".png");
        if (string.IsNullOrWhiteSpace(path)) return;

        await File.WriteAllBytesAsync(path, _latestPngBytes);
        StatusText.Text = $"Saved screenshot to: {path}";
    }

    private async void OnCopyClipboardClick(object sender, RoutedEventArgs e)
    {
        if (_latestPngBytes is null) return;
        var mem = new InMemoryRandomAccessStream();
        using (var writer = new DataWriter(mem.GetOutputStreamAt(0)))
        {
            writer.WriteBytes(_latestPngBytes);
            await writer.StoreAsync();
            writer.DetachStream();
        }
        mem.Seek(0);

        var package = new DataPackage();
        package.SetBitmap(RandomAccessStreamReference.CreateFromStream(mem));
        Clipboard.SetContent(package);
        StatusText.Text = "Screenshot copied to Windows clipboard.";
    }
}
