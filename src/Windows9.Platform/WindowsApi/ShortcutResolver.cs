using System.Runtime.InteropServices;
using System.Text;

namespace Windows9.Platform.WindowsApi;

internal sealed record ResolvedShortcut(string TargetPath, string? Arguments, string? WorkingDirectory);

/// <summary>
/// Resolves native Windows .lnk shortcut files using COM IShellLinkW / IPersistFile
/// without spawning external scripts or relying on third-party shell wrappers.
/// </summary>
internal static class ShortcutResolver
{
    public static ResolvedShortcut? TryResolve(string shortcutPath)
    {
        if (string.IsNullOrWhiteSpace(shortcutPath) || !File.Exists(shortcutPath))
        {
            return null;
        }

        object? shellLinkObj = null;
        try
        {
            var clsid = new Guid("00021401-0000-0000-C000-000000000046");
            var shellLinkType = Type.GetTypeFromCLSID(clsid);
            if (shellLinkType is null)
            {
                return null;
            }

            shellLinkObj = Activator.CreateInstance(shellLinkType);
            if (shellLinkObj is not IShellLinkW link || shellLinkObj is not IPersistFile persistFile)
            {
                return null;
            }

            persistFile.Load(shortcutPath, 0);

            var targetBuffer = new StringBuilder(1024);
            link.GetPath(targetBuffer, targetBuffer.Capacity, out _, 0);

            var argsBuffer = new StringBuilder(1024);
            link.GetArguments(argsBuffer, argsBuffer.Capacity);

            var workDirBuffer = new StringBuilder(1024);
            link.GetWorkingDirectory(workDirBuffer, workDirBuffer.Capacity);

            var target = targetBuffer.ToString().Trim();
            if (string.IsNullOrWhiteSpace(target))
            {
                return null;
            }

            var args = argsBuffer.ToString().Trim();
            var workDir = workDirBuffer.ToString().Trim();
            return new ResolvedShortcut(
                target,
                string.IsNullOrWhiteSpace(args) ? null : args,
                string.IsNullOrWhiteSpace(workDir) ? null : workDir);
        }
        catch
        {
            return null;
        }
        finally
        {
            if (shellLinkObj is not null && Marshal.IsComObject(shellLinkObj))
            {
                Marshal.ReleaseComObject(shellLinkObj);
            }
        }
    }

    [ComImport]
    [Guid("000214F9-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IShellLinkW
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszFile, int cchMaxPath, out WIN32_FIND_DATAW pfd, uint fFlags);
        void GetIDList(out nint ppidl);
        void SetIDList(nint pidl);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszName, int cchMaxName);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string pszName);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszDir, int cchMaxPath);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string pszDir);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszArgs, int cchMaxPath);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string pszArgs);
        void GetHotkey(out short pwHotkey);
        void SetHotkey(short wHotkey);
        void GetShowCmd(out int piShowCmd);
        void SetShowCmd(int iShowCmd);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszIconPath, int cchIconPath, out int piIcon);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string pszIconPath, int iIcon);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pszPathRel, uint dwReserved);
        void Resolve(nint hwnd, uint fFlags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string pszFile);
    }

    [ComImport]
    [Guid("0000010b-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IPersistFile
    {
        void GetClassID(out Guid pClassID);
        [PreserveSig]
        int IsDirty();
        void Load([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, uint dwMode);
        void Save([MarshalAs(UnmanagedType.LPWStr)] string pszFileName, [MarshalAs(UnmanagedType.Bool)] bool fRemember);
        void SaveCompleted([MarshalAs(UnmanagedType.LPWStr)] string pszFileName);
        void GetCurFile([MarshalAs(UnmanagedType.LPWStr)] out string ppszFileName);
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct WIN32_FIND_DATAW
    {
        public uint dwFileAttributes;
        public NativeMethods.FILETIME ftCreationTime;
        public NativeMethods.FILETIME ftLastAccessTime;
        public NativeMethods.FILETIME ftLastWriteTime;
        public uint nFileSizeHigh;
        public uint nFileSizeLow;
        public uint dwReserved0;
        public uint dwReserved1;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string cFileName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)]
        public string cAlternateFileName;
    }
}
