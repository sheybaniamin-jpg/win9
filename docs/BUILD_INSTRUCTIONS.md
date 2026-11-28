# Build Instructions — Windows 9 Performance Edition 9.0.0 Build 9000 (x64)

## Important Platform Requirement
Windows 9 Performance Edition is a genuine native **WinUI 3 + Windows App SDK 2.7.0** application (`net10.0-windows10.0.22621.0`, `win-x64`). Compiling WinUI 3 XAML (`XamlCompiler.exe`), Win32/COM platform interop, and Inno Setup installers requires a **Windows 10/11 x64** build machine (local PC or GitHub Actions `windows-latest` runner).

---

## Option A: Zero-Setup Cloud Build (Recommended for Beginners)

You do **not** need to install Visual Studio or .NET on your own computer:

1. Open this repository on GitHub (`https://github.com/sheybaniamin-jpg/win9`).
2. Click **Add file → Create new file**.
3. Name the file `.github/workflows/build-windows.yml`.
4. Copy the entire contents of [`docs/github-actions-build-windows.yml`](github-actions-build-windows.yml) into it and commit.
5. Open the **Actions** tab, wait ~3–4 minutes for `Build Windows 9 Performance Edition (x64)` to finish.
6. Download the artifact **`Windows9-Performance-Edition-9.0.0-Build9000-x64`**, which contains:
   - `Windows9-Performance-Setup-x64.exe` (Per-user installer, no admin privileges needed)
   - `Windows9-Performance-Portable-x64.zip` (Complete portable folder with `Windows9.App.exe`, `Windows9.Updater.exe`, and all `.dll` files)
   - `SHA256SUMS.txt`

---

## Option B: One-Command Local Build on Windows 10/11 (x64)

### Prerequisites
1. Windows 10 (19041+) or Windows 11 **64-bit (x64)**
2. **.NET 10 LTS SDK (x64)**:
   ```powershell
   winget install Microsoft.DotNet.SDK.10
   ```
3. **Inno Setup 6** (for generating `Windows9-Performance-Setup-x64.exe`):
   ```powershell
   winget install JRSoftware.InnoSetup
   ```

### Build, Test, and Package Everything
Open PowerShell in the repository root and run:
```powershell
.\scripts\build-release.ps1
```

Outputs generated in `releases\`:
- `releases\staging\Windows9-Performance-x64\Windows9.App.exe` + `Windows9.Updater.exe` + all `.dll` dependencies
- `releases\Windows9-Performance-Portable-x64.zip`
- `releases\Windows9-Performance-Setup-x64.exe`
- `releases\SHA256SUMS.txt`

---

## Option C: Building in Visual Studio 2022 / 2026

1. Install Visual Studio with the **.NET Desktop Development** and **Windows Application Development** workloads.
2. Open `Windows9Performance.sln`.
3. Select configuration **`Release`** and platform **`x64`**.
4. Set `Windows9.App` as the Startup Project and press **F5** (or Build → Build Solution).
5. Open Test Explorer (**Test → Run All Tests**) to run all 4 xUnit test suites (`Core.Tests`, `FileManager.Tests`, `Update.Tests`, `Performance.Tests`).
