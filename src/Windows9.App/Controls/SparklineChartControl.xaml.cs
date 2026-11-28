using Microsoft.UI;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using Microsoft.UI.Xaml.Shapes;
using Windows.Foundation;
using Windows.UI;

namespace Windows9.App.Controls;

public sealed partial class SparklineChartControl : UserControl
{
    private IReadOnlyList<double> _samples = [];
    private Color _strokeColor = Color.FromArgb(255, 43, 136, 216);

    public SparklineChartControl()
    {
        InitializeComponent();
    }

    public void UpdateSeries(string title, string currentDisplay, IReadOnlyList<double> samples, Color strokeColor)
    {
        TitleText.Text = title;
        ValueText.Text = currentDisplay;
        _samples = samples;
        _strokeColor = strokeColor;
        RenderChart();
    }

    private void OnCanvasSizeChanged(object sender, SizeChangedEventArgs e)
    {
        RenderChart();
    }

    private void RenderChart()
    {
        ChartCanvas.Children.Clear();
        var w = ChartCanvas.ActualWidth;
        var h = ChartCanvas.ActualHeight;
        if (w <= 4 || h <= 4) return;

        // Subtle 25/50/75% horizontal guide lines
        var gridBrush = new SolidColorBrush(Color.FromArgb(30, 140, 160, 185));
        for (var i = 1; i <= 3; i++)
        {
            var y = h * i / 4.0;
            ChartCanvas.Children.Add(new Line
            {
                X1 = 0,
                X2 = w,
                Y1 = y,
                Y2 = y,
                Stroke = gridBrush,
                StrokeThickness = 1
            });
        }

        if (_samples.Count == 0) return;

        var linePoints = new PointCollection();
        var fillPoints = new PointCollection();

        var count = Math.Max(2, _samples.Count);
        var stepX = w / (count - 1);

        fillPoints.Add(new Point(0, h));
        for (var i = 0; i < _samples.Count; i++)
        {
            var val = Math.Clamp(_samples[i], 0, 100);
            var x = _samples.Count == 1 ? w : i * stepX;
            var y = h - (val / 100.0) * (h - 4) - 2;
            var pt = new Point(x, y);
            linePoints.Add(pt);
            fillPoints.Add(pt);
        }

        var lastX = _samples.Count == 1 ? w : (_samples.Count - 1) * stepX;
        fillPoints.Add(new Point(lastX, h));

        var fillPolygon = new Polygon
        {
            Points = fillPoints,
            Fill = new SolidColorBrush(Color.FromArgb(48, _strokeColor.R, _strokeColor.G, _strokeColor.B))
        };

        var line = new Polyline
        {
            Points = linePoints,
            Stroke = new SolidColorBrush(_strokeColor),
            StrokeThickness = 2,
            StrokeLineJoin = PenLineJoin.Round
        };

        ChartCanvas.Children.Add(fillPolygon);
        ChartCanvas.Children.Add(line);
    }
}
