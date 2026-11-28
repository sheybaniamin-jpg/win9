# Release Notes — Windows 9 Performance Edition 9.0.0 (Build 9000)

- **Product:** Windows 9 Performance Edition
- **Version:** `9.0.0`
- **Build:** `9000`
- **Architecture:** `x64`
- **Release Date:** 2026-11-28
- **Channel:** Stable

## Highlights

### Native WinUI 3 Desktop Environment
- Built on **C#**, **.NET 10 LTS**, and **Windows App SDK 2.7.0** (unpackaged self-contained x64 deployment).
- Initial **Persian (fa-IR, RTL)** interface with live switching to **English (en-US, LTR)** and **Dark / Light** Fluent themes.
- Full Desktop workspace with custom wallpapers, draggable grid-snapped desktop icons, right-click context menus, Windowed & Full-Screen mode (with always-accessible Exit Full Screen pill and `F11` / `Esc`), Start Menu with real Windows `.lnk` program discovery and search, customizable Taskbar separating internal windows from real external host HWND windows, Notification Center & Quick Settings, and Window Manager with Snap Layouts and keyboard shortcuts.

### Real File Explorer
- Operates directly on host Windows drives and folders via native APIs.
- Supports browsing, breadcrumb & address bar navigation, history, multi-selection, sorting, filtering, recursive search, folder/text-file creation, rename, copy/cut/paste, move, properties, text/image preview, and confirmed deletion to the **Windows Recycle Bin** (`SHFileOperationW`).

### Genuine Performance Center
- Real-time CPU (total, per-core PDH, WMI model & clock, history chart, top processes), RAM (`GlobalMemoryStatusEx`), Disk (volumes + PDH read/write/active), GPU (WMI + PDH where available; unavailable sensors reported honestly), Process Manager with protected Windows system process guards, User-level HKCU Startup Manager with automatic JSON backup, Storage Analyzer with confirmed Recycle Bin cleanup, and evidence-based recommendations without fake optimization scores.

### Built-In Applications
- **Calculator** (Standard + Scientific, DEG/RAD, %, memory registers, history, keyboard input)
- **Notepad** (Real file Open/Save/Save As, Find & Replace, Undo/Redo, word/line/char stats, autosave)
- **Paint** (Pencil, Brush, Eraser, Line, Rectangle, Circle, color palette, stroke width, Undo/Redo, PNG & JPEG export)
- **Calendar** (Monthly grid + daily view + SQLite persistent events)
- **Clock** (Live Persian/Gregorian clock, Stopwatch with laps, Countdown Timer, SQLite persistent Alarms)
- **Screenshot Tool** (Real Win32 GDI full-screen, region, and window capture, PNG save, clipboard copy)
- **System Information** (Real hardware, BIOS, OS, RAM, CPU, GPU, and Windows 9 version diagnostics)

### SQLite Persistence & Software Updater
- Versioned SQLite migrations under `%LocalAppData%\Windows9Performance\Data\windows9.db` with backup & restore.
- HTTPS update feed checker (explicitly reports unconfigured state until connected), SemVer & build comparison, streaming download progress, SHA-256 verification, offline local `.zip` update installation, standalone `Windows9.Updater.exe` with automatic backup & rollback, and update history logging.
