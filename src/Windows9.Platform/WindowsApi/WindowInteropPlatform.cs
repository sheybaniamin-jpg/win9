using System.Diagnostics;
using Windows.Graphics.Imaging;
using Windows.Storage.Streams;
using Windows9.Core.Interfaces;
using Windows9.Core.Models;

namespace Windows9.Platform.WindowsApi;

public sealed class WindowInteropPlatform : IWindowInteropPlatform
{
    public List<ExternalWindowInfo> GetExternalTopLevelWindows(nint excludeWindowHandle)
    {
        var results = new List<ExternalWindowInfo>();
        var currentPid = Environment.ProcessId;

        NativeMethods.EnumWindows((hWnd, _) =>
        {
            if (hWnd == excludeWindowHandle || !NativeMethods.IsWindowVisible(hWnd))
            {
                return true;
            }

            var length = NativeMethods.GetWindowTextLengthW(hWnd);
            if (length <= 0)
            {
                return true;
            }

            var buffer = new char[length + 1];
            var copied = NativeMethods.GetWindowTextW(hWnd, buffer, buffer.Length);
            var title = copied > 0 ? new string(buffer, 0, copied).Trim() : string.Empty;
            if (string.IsNullOrWhiteSpace(title) || title is "Program Manager" or "Windows Input Experience")
            {
                return true;
            }

            _ = NativeMethods.GetWindowThreadProcessId(hWnd, out var pid);
            if ((int)pid == currentPid)
            {
                return true;
            }

            var procName = "External";
            try
            {
                using var proc = Process.GetProcessById((int)pid);
                procName = proc.ProcessName;
            }
            catch
            {
                // Process may have exited or restricted
            }

            results.Add(new ExternalWindowInfo
            {
                Handle = hWnd,
                Title = title,
                ProcessId = (int)pid,
                ProcessName = procName,
                IsMinimized = NativeMethods.IsIconic(hWnd)
            });

            return true;
        }, nint.Zero);

        return results.Take(32).ToList();
    }

    public bool ActivateExternalWindow(nint handle)
    {
        if (handle == nint.Zero) return false;
        if (NativeMethods.IsIconic(handle))
        {
            NativeMethods.ShowWindow(handle, NativeMethods.SW_RESTORE);
        }
        return NativeMethods.SetForegroundWindow(handle);
    }

    public bool MinimizeExternalWindow(nint handle)
    {
        if (handle == nint.Zero) return false;
        return NativeMethods.ShowWindow(handle, NativeMethods.SW_MINIMIZE);
    }

    public (int Width, int Height) GetPrimaryScreenResolution()
    {
        var w = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXSCREEN);
        var h = NativeMethods.GetSystemMetrics(NativeMethods.SM_CYSCREEN);
        return (Math.Max(w, 1), Math.Max(h, 1));
    }

    public Task<byte[]?> CaptureFullScreenPngAsync(CancellationToken cancellationToken = default)
    {
        var x = NativeMethods.GetSystemMetrics(NativeMethods.SM_XVIRTUALSCREEN);
        var y = NativeMethods.GetSystemMetrics(NativeMethods.SM_YVIRTUALSCREEN);
        var w = NativeMethods.GetSystemMetrics(NativeMethods.SM_CXVIRTUALSCREEN);
        var h = NativeMethods.GetSystemMetrics(NativeMethods.SM_CYVIRTUALSCREEN);
        if (w <= 0 || h <= 0)
        {
            (w, h) = GetPrimaryScreenResolution();
            x = 0;
            y = 0;
        }
        return CaptureScreenRegionPngAsync(x, y, w, h, cancellationToken);
    }

    public Task<byte[]?> CaptureWindowPngAsync(nint hwnd, CancellationToken cancellationToken = default)
    {
        if (hwnd == nint.Zero || !NativeMethods.GetWindowRect(hwnd, out var rect) || rect.Width <= 0 || rect.Height <= 0)
        {
            return Task.FromResult<byte[]?>(null);
        }

        return CaptureRegionInternalAsync(rect.Left, rect.Top, rect.Width, rect.Height, hwnd, cancellationToken);
    }

    public Task<byte[]?> CaptureScreenRegionPngAsync(int x, int y, int width, int height, CancellationToken cancellationToken = default)
    {
        if (width <= 0 || height <= 0)
        {
            return Task.FromResult<byte[]?>(null);
        }

        return CaptureRegionInternalAsync(x, y, width, height, nint.Zero, cancellationToken);
    }

    private static async Task<byte[]?> CaptureRegionInternalAsync(int x, int y, int width, int height, nint specificWindow, CancellationToken cancellationToken)
    {
        var desktopHwnd = NativeMethods.GetDesktopWindow();
        var srcDc = NativeMethods.GetWindowDC(desktopHwnd);
        if (srcDc == nint.Zero) return null;

        var memDc = nint.Zero;
        var hBitmap = nint.Zero;
        var oldObj = nint.Zero;
        try
        {
            memDc = NativeMethods.CreateCompatibleDC(srcDc);
            hBitmap = NativeMethods.CreateCompatibleBitmap(srcDc, width, height);
            oldObj = NativeMethods.SelectObject(memDc, hBitmap);

            var captured = false;
            if (specificWindow != nint.Zero)
            {
                captured = NativeMethods.PrintWindow(specificWindow, memDc, NativeMethods.PW_RENDERFULLCONTENT);
            }

            if (!captured)
            {
                captured = NativeMethods.BitBlt(
                    memDc, 0, 0, width, height,
                    srcDc, x, y,
                    NativeMethods.SRCCOPY | NativeMethods.CAPTUREBLT);
            }

            if (!captured)
            {
                return null;
            }

            var bmi = new NativeMethods.BITMAPINFO();
            bmi.bmiHeader.biSize = (uint)System.Runtime.InteropServices.Marshal.SizeOf<NativeMethods.BITMAPINFOHEADER>();
            bmi.bmiHeader.biWidth = width;
            bmi.bmiHeader.biHeight = -height; // Top-down DIB
            bmi.bmiHeader.biPlanes = 1;
            bmi.bmiHeader.biBitCount = 32;
            bmi.bmiHeader.biCompression = 0; // BI_RGB

            var pixels = new byte[width * height * 4];
            var scanLines = NativeMethods.GetDIBits(memDc, hBitmap, 0, (uint)height, pixels, ref bmi, NativeMethods.DIB_RGB_COLORS);
            if (scanLines == 0)
            {
                return null;
            }

            // Ensure opaque alpha channel for BitBlt results
            for (var i = 3; i < pixels.Length; i += 4)
            {
                pixels[i] = 255;
            }

            cancellationToken.ThrowIfCancellationRequested();
            return await EncodeBgraToPngAsync(pixels, (uint)width, (uint)height).ConfigureAwait(false);
        }
        finally
        {
            if (oldObj != nint.Zero && memDc != nint.Zero) NativeMethods.SelectObject(memDc, oldObj);
            if (hBitmap != nint.Zero) NativeMethods.DeleteObject(hBitmap);
            if (memDc != nint.Zero) NativeMethods.DeleteDC(memDc);
            NativeMethods.ReleaseDC(desktopHwnd, srcDc);
        }
    }

    private static async Task<byte[]> EncodeBgraToPngAsync(byte[] bgraPixels, uint width, uint height)
    {
        using var stream = new InMemoryRandomAccessStream();
        var encoder = await BitmapEncoder.CreateAsync(BitmapEncoder.PngEncoderId, stream);
        encoder.SetPixelData(
            BitmapPixelFormat.Bgra8,
            BitmapAlphaMode.Premultiplied,
            width,
            height,
            96.0,
            96.0,
            bgraPixels);
        await encoder.FlushAsync();

        var size = (uint)stream.Size;
        var output = new byte[size];
        using var reader = new DataReader(stream.GetInputStreamAt(0));
        await reader.LoadAsync(size);
        reader.ReadBytes(output);
        return output;
    }
}
