using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Windows.Foundation;
using Windows9.Core.Models;

namespace Windows9.App.Controls;

public sealed partial class ManagedWindowControl : UserControl
{
    public ManagedWindowState WindowState { get; }

    private bool _isDragging;
    private bool _isResizing;
    private Point _dragStartPointer;
    private double _dragStartLeft;
    private double _dragStartTop;
    private double _resizeStartWidth;
    private double _resizeStartHeight;

    public event EventHandler<string>? FocusRequested;
    public event EventHandler<string>? MinimizeRequested;
    public event EventHandler<string>? MaximizeToggleRequested;
    public event EventHandler<string>? CloseRequested;
    public event EventHandler<(string WindowId, SnapLayoutMode Layout)>? SnapRequested;

    public ManagedWindowControl(ManagedWindowState state, UIElement content)
    {
        WindowState = state;
        InitializeComponent();
        WindowIcon.Glyph = state.IconGlyph;
        TitleText.Text = state.Title;
        BodyContentHost.Content = content;
        SyncVisualState();
    }

    public void SyncVisualState()
    {
        TitleText.Text = WindowState.Title;
        Visibility = WindowState.State == WindowStateMode.Minimized ? Visibility.Collapsed : Visibility.Visible;
        Width = WindowState.Width;
        Height = WindowState.Height;
        Canvas.SetLeft(this, WindowState.Left);
        Canvas.SetTop(this, WindowState.Top);
        Canvas.SetZIndex(this, WindowState.ZIndex);
        OuterFrame.BorderThickness = WindowState.IsActive ? new Thickness(1.5) : new Thickness(1);
        OuterFrame.Opacity = WindowState.IsActive ? 1.0 : 0.96;
        MaximizeGlyph.Glyph = WindowState.State == WindowStateMode.Maximized ? "\uE923" : "\uE922";
        ResizeGrip.Visibility = WindowState.State == WindowStateMode.Maximized ? Visibility.Collapsed : Visibility.Visible;
    }

    private void OnWindowPointerPressed(object sender, PointerRoutedEventArgs e)
    {
        FocusRequested?.Invoke(this, WindowState.WindowId);
    }

    private void OnTitleBarPointerPressed(object sender, PointerRoutedEventArgs e)
    {
        FocusRequested?.Invoke(this, WindowState.WindowId);
        if (WindowState.State == WindowStateMode.Maximized) return;

        var pt = e.GetCurrentPoint(Parent as UIElement);
        if (!pt.Properties.IsLeftButtonPressed) return;

        _isDragging = true;
        _dragStartPointer = pt.Position;
        _dragStartLeft = WindowState.Left;
        _dragStartTop = WindowState.Top;
        TitleBarArea.CapturePointer(e.Pointer);
    }

    private void OnTitleBarPointerMoved(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDragging) return;
        var pt = e.GetCurrentPoint(Parent as UIElement).Position;
        var dx = pt.X - _dragStartPointer.X;
        var dy = pt.Y - _dragStartPointer.Y;
        WindowState.Left = Math.Max(-WindowState.Width + 140, _dragStartLeft + dx);
        WindowState.Top = Math.Max(0, _dragStartTop + dy);
        WindowState.SnapLayout = SnapLayoutMode.None;
        Canvas.SetLeft(this, WindowState.Left);
        Canvas.SetTop(this, WindowState.Top);
    }

    private void OnTitleBarPointerReleased(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDragging) return;
        _isDragging = false;
        TitleBarArea.ReleasePointerCapture(e.Pointer);
    }

    private void OnTitleBarDoubleTapped(object sender, DoubleTappedRoutedEventArgs e)
    {
        MaximizeToggleRequested?.Invoke(this, WindowState.WindowId);
    }

    private void OnResizePointerPressed(object sender, PointerRoutedEventArgs e)
    {
        FocusRequested?.Invoke(this, WindowState.WindowId);
        var pt = e.GetCurrentPoint(Parent as UIElement);
        if (!pt.Properties.IsLeftButtonPressed) return;

        _isResizing = true;
        _dragStartPointer = pt.Position;
        _resizeStartWidth = WindowState.Width;
        _resizeStartHeight = WindowState.Height;
        ResizeGrip.CapturePointer(e.Pointer);
        e.Handled = true;
    }

    private void OnResizePointerMoved(object sender, PointerRoutedEventArgs e)
    {
        if (!_isResizing) return;
        var pt = e.GetCurrentPoint(Parent as UIElement).Position;
        WindowState.Width = Math.Max(360, _resizeStartWidth + (pt.X - _dragStartPointer.X));
        WindowState.Height = Math.Max(260, _resizeStartHeight + (pt.Y - _dragStartPointer.Y));
        Width = WindowState.Width;
        Height = WindowState.Height;
        e.Handled = true;
    }

    private void OnResizePointerReleased(object sender, PointerRoutedEventArgs e)
    {
        if (!_isResizing) return;
        _isResizing = false;
        ResizeGrip.ReleasePointerCapture(e.Pointer);
        e.Handled = true;
    }

    private void OnMinimizeClick(object sender, RoutedEventArgs e) => MinimizeRequested?.Invoke(this, WindowState.WindowId);
    private void OnMaximizeClick(object sender, RoutedEventArgs e) => MaximizeToggleRequested?.Invoke(this, WindowState.WindowId);
    private void OnCloseClick(object sender, RoutedEventArgs e) => CloseRequested?.Invoke(this, WindowState.WindowId);

    private void OnSnapLeftClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.LeftHalf));
    private void OnSnapRightClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.RightHalf));
    private void OnSnapTopClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.TopHalf));
    private void OnSnapBottomClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.BottomHalf));
    private void OnSnapTopLeftClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.TopLeftQuarter));
    private void OnSnapTopRightClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.TopRightQuarter));
    private void OnSnapBottomLeftClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.BottomLeftQuarter));
    private void OnSnapBottomRightClick(object sender, RoutedEventArgs e) => SnapRequested?.Invoke(this, (WindowState.WindowId, SnapLayoutMode.BottomRightQuarter));
}
