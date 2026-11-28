using Microsoft.Extensions.DependencyInjection;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Windows.ApplicationModel.DataTransfer;
using Windows9.Core.Constants;
using Windows9.Core.Interfaces;
using Windows9.Core.Utilities;

namespace Windows9.App.Views.Apps;

public sealed partial class SystemInfoAppView : UserControl
{
    private readonly IPerformanceService _performance;
    private string _reportText = string.Empty;

    public SystemInfoAppView()
    {
        InitializeComponent();
        _performance = App.Services.GetRequiredService<IPerformanceService>();
        ProductTitleText.Text = ProductInfo.ProductName;
        ProductSubtitleText.Text = $"Version {ProductInfo.VersionString} — Build {ProductInfo.BuildNumber} ({ProductInfo.Architecture})";
        Loaded += async (_, _) => await LoadInfoAsync();
    }

    private async Task LoadInfoAsync()
    {
        var info = await _performance.GetSystemDeviceInfoAsync();
        _reportText =
            $"Product:             {ProductInfo.FullVersionDisplay}\n" +
            $"App Data Directory:  {ProductInfo.AppDataRoot}\n" +
            $"Runtime:             {info.DotNetRuntime}\n" +
            $"------------------------------------------------------------\n" +
            $"Device Name:         {info.DeviceName}\n" +
            $"User Account:        {info.UserName}\n" +
            $"Host OS:             {info.HostOsCaption}\n" +
            $"Host OS Version:     {info.HostOsVersion}\n" +
            $"Architecture:        {info.OsArchitecture}\n" +
            $"Manufacturer:        {info.SystemManufacturer}\n" +
            $"Model:               {info.SystemModel}\n" +
            $"BIOS:                {info.BiosVersion}\n" +
            $"Processor:           {info.ProcessorName}\n" +
            $"Logical Processors:  {info.LogicalProcessors}\n" +
            $"Physical Memory:     {FormatHelper.FormatBytes(info.TotalRamBytes)}\n" +
            $"Graphics Adapter:    {info.GpuSummary}\n" +
            $"System Uptime:       {FormatHelper.FormatUptime(info.SystemUptime)}";

        DeviceDetailsText.Text = _reportText;
    }

    private async void OnRefreshClick(object sender, RoutedEventArgs e) => await LoadInfoAsync();

    private void OnCopyReportClick(object sender, RoutedEventArgs e)
    {
        var pkg = new DataPackage();
        pkg.SetText(_reportText);
        Clipboard.SetContent(pkg);
    }
}
