using System.Runtime.InteropServices.WindowsRuntime;
using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using Microsoft.UI.Xaml.Media.Imaging;
using Microsoft.UI.Xaml.Shapes;
using Windows.Foundation;
using Windows.Graphics.Imaging;
using Windows.Storage;
using Windows.UI;
using Windows9.App.Helpers;
using Windows9.Core.Models;

namespace Windows9.App.Views.Apps;

public sealed partial class PaintAppView : UserControl
{
    private PaintToolMode _tool = PaintToolMode.Pencil;
    private Color _activeColor = Color.FromArgb(255, 17, 17, 17);
    private bool _isDrawing;
    private Point _startPoint;
    private Polyline? _activePolyline;
    private Shape? _activeShape;
    private readonly Stack<UIElement> _undoStack = new();
    private readonly Stack<UIElement> _redoStack = new();

    public PaintAppView()
    {
        InitializeComponent();
    }

    private void OnSelectTool(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && Enum.TryParse<PaintToolMode>(btn.Tag as string, out var mode))
        {
            _tool = mode;
        }
    }

    private void OnColorChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ColorCombo.SelectedItem is ComboBoxItem item && item.Tag is string hex && hex.Length == 9)
        {
            _activeColor = Color.FromArgb(
                Convert.ToByte(hex[1..3], 16),
                Convert.ToByte(hex[3..5], 16),
                Convert.ToByte(hex[5..7], 16),
                Convert.ToByte(hex[7..9], 16));
        }
    }

    private void OnCanvasPointerPressed(object sender, PointerRoutedEventArgs e)
    {
        var pt = e.GetCurrentPoint(DrawCanvas).Position;
        _isDrawing = true;
        _startPoint = pt;
        DrawCanvas.CapturePointer(e.Pointer);
        _redoStack.Clear();

        var strokeThickness = _tool == PaintToolMode.Brush ? SizeSlider.Value * 2.2 : SizeSlider.Value;
        var brush = new SolidColorBrush(_tool == PaintToolMode.Eraser ? Colors.White : _activeColor);

        if (_tool is PaintToolMode.Pencil or PaintToolMode.Brush or PaintToolMode.Eraser)
        {
            _activePolyline = new Polyline
            {
                Stroke = brush,
                StrokeThickness = _tool == PaintToolMode.Eraser ? Math.Max(12, strokeThickness * 2) : strokeThickness,
                StrokeLineJoin = PenLineJoin.Round,
                StrokeStartLineCap = PenLineCap.Round,
                StrokeEndLineCap = PenLineCap.Round
            };
            _activePolyline.Points.Add(pt);
            DrawCanvas.Children.Add(_activePolyline);
            _undoStack.Push(_activePolyline);
        }
        else if (_tool == PaintToolMode.Line)
        {
            var line = new Line { X1 = pt.X, Y1 = pt.Y, X2 = pt.X, Y2 = pt.Y, Stroke = brush, StrokeThickness = strokeThickness };
            _activeShape = line;
            DrawCanvas.Children.Add(line);
            _undoStack.Push(line);
        }
        else if (_tool == PaintToolMode.Rectangle)
        {
            var rect = new Rectangle { Stroke = brush, StrokeThickness = strokeThickness, Width = 1, Height = 1 };
            Canvas.SetLeft(rect, pt.X);
            Canvas.SetTop(rect, pt.Y);
            _activeShape = rect;
            DrawCanvas.Children.Add(rect);
            _undoStack.Push(rect);
        }
        else if (_tool == PaintToolMode.Circle)
        {
            var ellipse = new Ellipse { Stroke = brush, StrokeThickness = strokeThickness, Width = 1, Height = 1 };
            Canvas.SetLeft(ellipse, pt.X);
            Canvas.SetTop(ellipse, pt.Y);
            _activeShape = ellipse;
            DrawCanvas.Children.Add(ellipse);
            _undoStack.Push(ellipse);
        }
    }

    private void OnCanvasPointerMoved(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDrawing) return;
        var pt = e.GetCurrentPoint(DrawCanvas).Position;

        if (_activePolyline is not null)
        {
            _activePolyline.Points.Add(pt);
        }
        else if (_activeShape is Line line)
        {
            line.X2 = pt.X;
            line.Y2 = pt.Y;
        }
        else if (_activeShape is Rectangle or Ellipse)
        {
            var left = Math.Min(_startPoint.X, pt.X);
            var top = Math.Min(_startPoint.Y, pt.Y);
            Canvas.SetLeft(_activeShape, left);
            Canvas.SetTop(_activeShape, top);
            _activeShape.Width = Math.Max(1, Math.Abs(pt.X - _startPoint.X));
            _activeShape.Height = Math.Max(1, Math.Abs(pt.Y - _startPoint.Y));
        }
    }

    private void OnCanvasPointerReleased(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDrawing) return;
        _isDrawing = false;
        _activePolyline = null;
        _activeShape = null;
        DrawCanvas.ReleasePointerCapture(e.Pointer);
    }

    private void OnUndoClick(object sender, RoutedEventArgs e)
    {
        if (_undoStack.Count == 0) return;
        var el = _undoStack.Pop();
        DrawCanvas.Children.Remove(el);
        _redoStack.Push(el);
    }

    private void OnRedoClick(object sender, RoutedEventArgs e)
    {
        if (_redoStack.Count == 0) return;
        var el = _redoStack.Pop();
        DrawCanvas.Children.Add(el);
        _undoStack.Push(el);
    }

    private void OnClearClick(object sender, RoutedEventArgs e)
    {
        DrawCanvas.Children.Clear();
        _undoStack.Clear();
        _redoStack.Clear();
    }

    private async void OnExportPngClick(object sender, RoutedEventArgs e) =>
        await ExportCanvasAsync("PNG Image", ".png", BitmapEncoder.PngEncoderId);

    private async void OnExportJpegClick(object sender, RoutedEventArgs e) =>
        await ExportCanvasAsync("JPEG Image", ".jpg", BitmapEncoder.JpegEncoderId);

    private async Task ExportCanvasAsync(string label, string ext, Guid encoderId)
    {
        var path = await WindowDialogHelper.PickSaveFileAsync($"Windows9-Drawing-{DateTime.Now:yyyyMMdd-HHmm}", label, ext);
        if (string.IsNullOrWhiteSpace(path)) return;

        var renderTarget = new RenderTargetBitmap();
        await renderTarget.RenderAsync(DrawCanvas);
        var pixelBuffer = await renderTarget.GetPixelsAsync();
        var bytes = pixelBuffer.ToArray();

        var file = await StorageFile.GetFileFromPathAsync(EnsureFileExists(path));
        using var stream = await file.OpenAsync(FileAccessMode.ReadWrite);
        stream.Size = 0;
        var encoder = await BitmapEncoder.CreateAsync(encoderId, stream);
        encoder.SetPixelData(
            BitmapPixelFormat.Bgra8,
            BitmapAlphaMode.Premultiplied,
            (uint)renderTarget.PixelWidth,
            (uint)renderTarget.PixelHeight,
            96, 96, bytes);
        await encoder.FlushAsync();
    }

    private static string EnsureFileExists(string path)
    {
        if (!File.Exists(path))
        {
            using var _ = File.Create(path);
        }
        return path;
    }
}
