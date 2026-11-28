using System.Globalization;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Input;
using Windows.System;
using Windows9.Core.Models;
using Windows9.Core.Utilities;

namespace Windows9.App.Views.Apps;

public sealed partial class CalculatorAppView : UserControl
{
    private readonly ScientificCalculatorEngine _engine = new();
    private double _lastValue;

    public CalculatorAppView()
    {
        InitializeComponent();
        UpdateMemoryLabel();
    }

    private void OnModeChanged(object sender, RoutedEventArgs e)
    {
        ScientificPanel.Visibility = ScientificToggle.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
    }

    private void OnToggleAngleUnit(object sender, RoutedEventArgs e)
    {
        _engine.UseDegrees = !_engine.UseDegrees;
        AngleUnitBtn.Content = _engine.UseDegrees ? "DEG" : "RAD";
    }

    private void OnTokenClick(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn && btn.Tag is string token)
        {
            ExpressionBox.Text += token;
            ExpressionBox.SelectionStart = ExpressionBox.Text.Length;
        }
    }

    private void OnClearClick(object sender, RoutedEventArgs e)
    {
        ExpressionBox.Text = string.Empty;
        ResultDisplayText.Text = "0";
    }

    private void OnBackspaceClick(object sender, RoutedEventArgs e)
    {
        if (ExpressionBox.Text.Length > 0)
        {
            ExpressionBox.Text = ExpressionBox.Text[..^1];
        }
    }

    private void OnExpressionKeyDown(object sender, KeyRoutedEventArgs e)
    {
        if (e.Key == VirtualKey.Enter)
        {
            EvaluateCurrent();
            e.Handled = true;
        }
    }

    private void OnEvaluateClick(object sender, RoutedEventArgs e) => EvaluateCurrent();

    private void EvaluateCurrent()
    {
        var (ok, value, formatted, error) = _engine.Evaluate(ExpressionBox.Text);
        if (ok)
        {
            _lastValue = value;
            ResultDisplayText.Text = formatted;
            HistoryList.ItemsSource = null;
            HistoryList.ItemsSource = _engine.History.ToList();
        }
        else
        {
            ResultDisplayText.Text = error ?? "Error";
        }
    }

    private double CurrentNumericValue()
    {
        if (double.TryParse(ExpressionBox.Text, CultureInfo.InvariantCulture, out var parsed))
        {
            return parsed;
        }
        return _lastValue;
    }

    private void OnMemoryClear(object sender, RoutedEventArgs e) { _engine.MemoryClear(); UpdateMemoryLabel(); }
    private void OnMemoryRecall(object sender, RoutedEventArgs e) { ExpressionBox.Text += _engine.MemoryRecall().ToString("G12", CultureInfo.InvariantCulture); }
    private void OnMemoryAdd(object sender, RoutedEventArgs e) { _engine.MemoryAdd(CurrentNumericValue()); UpdateMemoryLabel(); }
    private void OnMemorySub(object sender, RoutedEventArgs e) { _engine.MemorySubtract(CurrentNumericValue()); UpdateMemoryLabel(); }
    private void OnMemoryStore(object sender, RoutedEventArgs e) { _engine.MemoryStore(CurrentNumericValue()); UpdateMemoryLabel(); }

    private void UpdateMemoryLabel()
    {
        MemoryIndicatorText.Text = _engine.HasMemory
            ? $"Memory: {_engine.MemoryValue.ToString("G12", CultureInfo.InvariantCulture)}"
            : "Memory: Empty";
    }

    private void OnHistoryClick(object sender, ItemClickEventArgs e)
    {
        if (e.ClickedItem is CalculatorHistoryItem item)
        {
            ExpressionBox.Text = item.Expression;
            ResultDisplayText.Text = item.Result;
        }
    }
}
