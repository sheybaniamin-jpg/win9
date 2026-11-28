using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Microsoft.UI.Xaml.Media;
using Windows.Foundation;
using Windows.UI;
using Windows9.Core.Models;

namespace Windows9.App.Controls;

public sealed partial class DesktopIconControl : UserControl
{
    public DesktopItem Item { get; }
    private bool _snapToGrid = true;
    private bool _isDragging;
    private Point _startPointer;
    private double _startX;
    private double _startY;

    public event EventHandler<DesktopItem>? Selected;
    public event EventHandler<DesktopItem>? OpenRequested;
    public event EventHandler<DesktopItem>? PositionChanged;
    public event EventHandler<DesktopItem>? RenameRequested;
    public event EventHandler<DesktopItem>? OpenLocationRequested;
    public event EventHandler<DesktopItem>? PropertiesRequested;
    public event EventHandler<DesktopItem>? DeleteRequested;

    public DesktopIconControl(DesktopItem item, DesktopIconSize size, bool snapToGrid)
    {
        Item = item;
        _snapToGrid = snapToGrid;
        InitializeComponent();
        ApplyItemMetadata(size);
    }

    public void ApplyItemMetadata(DesktopIconSize size)
    {
        GlyphIcon.Glyph = Item.IconGlyph;
        LabelText.Text = Item.Name;
        Opacity = Item.TargetExists ? 1.0 : 0.6;

        (IconTile.Width, GlyphBadge.Width, GlyphBadge.Height, GlyphIcon.FontSize) = size switch
        {
            DesktopIconSize.Small => (82.0, 34.0, 34.0, 17.0),
            DesktopIconSize.Large => (116.0, 56.0, 56.0, 28.0),
            _ => (96.0, 44.0, 44.0, 22.0)
        };

        Canvas.SetLeft(this, Item.PosX);
        Canvas.SetTop(this, Item.PosY);
        UpdateSelectionVisual();

        var hasRealPath = Item.Kind != DesktopItemKind.BuiltInApp && !string.IsNullOrWhiteSpace(Item.TargetPath);
        MenuOpenLocation.IsEnabled = hasRealPath;
        MenuProperties.IsEnabled = hasRealPath;
    }

    public void UpdateSelectionVisual()
    {
        if (Item.IsSelected)
        {
            IconTile.Background = new SolidColorBrush(Color.FromArgb(95, 43, 136, 216));
            IconTile.BorderBrush = new SolidColorBrush(Color.FromArgb(190, 120, 190, 255));
        }
        else
        {
            IconTile.Background = new SolidColorBrush(Colors.Transparent);
            IconTile.BorderBrush = new SolidColorBrush(Colors.Transparent);
        }
    }

    private void OnPointerPressed(object sender, PointerRoutedEventArgs e)
    {
        var pt = e.GetCurrentPoint(Parent as UIElement);
        if (!pt.Properties.IsLeftButtonPressed) return;

        Selected?.Invoke(this, Item);
        _isDragging = true;
        _startPointer = pt.Position;
        _startX = Item.PosX;
        _startY = Item.PosY;
        IconTile.CapturePointer(e.Pointer);
        e.Handled = true;
    }

    private void OnPointerMoved(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDragging) return;
        var pt = e.GetCurrentPoint(Parent as UIElement).Position;
        var nextX = Math.Max(8, _startX + (pt.X - _startPointer.X));
        var nextY = Math.Max(8, _startY + (pt.Y - _startPointer.Y));
        Item.PosX = nextX;
        Item.PosY = nextY;
        Canvas.SetLeft(this, nextX);
        Canvas.SetTop(this, nextY);
    }

    private void OnPointerReleased(object sender, PointerRoutedEventArgs e)
    {
        if (!_isDragging) return;
        _isDragging = false;
        IconTile.ReleasePointerCapture(e.Pointer);

        if (_snapToGrid)
        {
            const double cellW = 108;
            const double cellH = 104;
            Item.GridColumn = Math.Max(0, (int)Math.Round((Item.PosX - 20) / cellW));
            Item.GridRow = Math.Max(0, (int)Math.Round((Item.PosY - 20) / cellH));
            Item.PosX = 20 + Item.GridColumn * cellW;
            Item.PosY = 20 + Item.GridRow * cellH;
            Canvas.SetLeft(this, Item.PosX);
            Canvas.SetTop(this, Item.PosY);
        }

        PositionChanged?.Invoke(this, Item);
    }

    private void OnDoubleTapped(object sender, DoubleTappedRoutedEventArgs e)
    {
        OpenRequested?.Invoke(this, Item);
        e.Handled = true;
    }

    private void OnRightTapped(object sender, RightTappedRoutedEventArgs e)
    {
        Selected?.Invoke(this, Item);
        e.Handled = true;
    }

    private void OnOpenMenuClick(object sender, RoutedEventArgs e) => OpenRequested?.Invoke(this, Item);
    private void OnRenameMenuClick(object sender, RoutedEventArgs e) => RenameRequested?.Invoke(this, Item);
    private void OnOpenLocationClick(object sender, RoutedEventArgs e) => OpenLocationRequested?.Invoke(this, Item);
    private void OnPropertiesClick(object sender, RoutedEventArgs e) => PropertiesRequested?.Invoke(this, Item);
    private void OnRemoveClick(object sender, RoutedEventArgs e) => DeleteRequested?.Invoke(this, Item);
}
