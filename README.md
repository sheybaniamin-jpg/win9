# Windows 9 Performance Edition — Version 9.0.0 Build 9000 (x64)

Native Windows Desktop Environment Application built with **C#**, **.NET 10 LTS**, **WinUI 3**, **Windows App SDK 2.7.0**, **Win32 APIs**, **SQLite**, and **MVVM + Dependency Injection**.

- Persian Documentation (Primary): [`README.fa.md`](README.fa.md)
- Build Instructions (Cloud GitHub Actions & Local Windows x64): [`docs/BUILD_INSTRUCTIONS.md`](docs/BUILD_INSTRUCTIONS.md)
- Release Notes: [`docs/RELEASE_NOTES_9.0.0.md`](docs/RELEASE_NOTES_9.0.0.md)
- Test & Verification Report: [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md)
- Update System Architecture: [`docs/UPDATE_ARCHITECTURE.md`](docs/UPDATE_ARCHITECTURE.md)
- Example Update Manifest: [`releases/update-manifest.example.json`](releases/update-manifest.example.json)

## Quick Build on Windows 10/11 (x64)

```powershell
.\scripts\build-release.ps1
```

This builds `Release|x64`, executes all 4 xUnit test suites, publishes the self-contained `Windows9.App.exe`, `Windows9.Updater.exe`, and all runtime `.dll` files, packages `releases/Windows9-Performance-Portable-x64.zip`, and compiles `releases/Windows9-Performance-Setup-x64.exe` via Inno Setup 6.

## Zero-Setup Cloud Build (GitHub Actions)

Copy [`docs/github-actions-build-windows.yml`](docs/github-actions-build-windows.yml) to `.github/workflows/build-windows.yml` in GitHub to build and download `Windows9-Performance-Setup-x64.exe` and `Windows9-Performance-Portable-x64.zip` directly from GitHub's `windows-latest` runners.
