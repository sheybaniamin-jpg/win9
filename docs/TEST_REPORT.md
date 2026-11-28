# Test & Verification Report — Windows 9 Performance Edition 9.0.0 Build 9000 (x64)

**Report Date:** 2026-11-28  
**Target Product:** `Windows 9 Performance Edition` `9.0.0` `Build 9000` (`x64`)  
**Development Environment:** Debian GNU/Linux 12 (`x86_64`) sandbox (non-Windows host)

---

## 1. Environment Transparency Notice

Per the project's strict engineering honesty policy:
- This repository was developed inside a **Linux x86_64 sandbox** without a Windows SDK, WinUI 3 XAML compiler (`XamlCompiler.exe`), `.NET 10 SDK`, `Inno Setup`, or outbound network access to `api.nuget.org` / `builds.dotnet.microsoft.com`, and the sandbox GitHub App token does not possess the `workflows` scope required to push `.github/workflows/*.yml`.
- **Therefore, Windows x64 binary compilation (`Windows9.App.exe`, `Windows9.Updater.exe`, `.dll` files), `dotnet test` execution, live WinUI 3 UI execution, and `Windows9-Performance-Setup-x64.exe` installation testing have NOT been executed in this Linux container and MUST be run on Windows 10/11 x64 (locally via `.\scripts\build-release.ps1` or via GitHub Actions using `docs/github-actions-build-windows.yml`).**
- No fake `.exe`, dummy `.dll`, or simulated runtime test results were fabricated.

---

## 2. Automated Verification Completed & Passed in This Environment

Executed via `scripts/validate-source.py` and deep cross-file AST/symbol checks:

| Verification Check | Scope | Result |
|---|---|---|
| C# grammar syntax parsing (`tree-sitter-c-sharp`) | 61 `.cs` files across all 9 projects | **PASSED (0 syntax errors)** |
| Strict XML parsing | 30 XML files (`.xaml`, `.csproj`, `Directory.Build.props`, `app.manifest`) | **PASSED (0 errors)** |
| XAML ↔ Code-Behind integrity (`x:Class`, namespace, `partial class`, all event handlers, `x:Name` refs) | 19 `.xaml` + `.xaml.cs` pairs | **PASSED (0 mismatches)** |
| XAML `{Binding ...}` property validation against `Windows9.Core.Models` | All DataTemplates & Views | **PASSED (0 missing bindings)** |
| XAML `{ThemeResource}` / `{StaticResource}` key validation | `Styles/ThemeResources.xaml` + all Views | **PASSED (0 undefined keys)** |
| Interface contract coverage & DI constructor registration audit | All 13 interfaces & `App.xaml.cs` DI container | **PASSED (0 missing registrations)** |
| Solution & `.csproj` project/content/icon path integrity | `Windows9Performance.sln` (9 projects) | **PASSED (0 broken paths)** |
| Live SQLite schema & migration execution (`sqlite3`) | `DatabaseMigrations.cs` v1 & v2 (8 tables, 4 indexes, UPSERT queries) | **PASSED** |
| Binary visual assets validation (`Pillow`) | `windows9.ico` (7 sizes: 16–256px) + 3 × `1920x1080` PNG wallpapers | **PASSED** |
| Release manifest schema & Inno Setup script directive audit | `releases/update-manifest.example.json`, `installer/Windows9Performance.iss` | **PASSED** |
| Source archive generation & ZIP integrity test | `releases/Windows9-Performance-Source-9.0.0.zip` | **PASSED** |

---

## 3. Acceptance Test Suites Ready for Execution on Windows x64 (`dotnet test`)

All 4 xUnit test projects are implemented and wired into `scripts/build-release.ps1`:

1. **`tests/Core.Tests`** (`DatabaseAndCoreTests.cs`)
   - Official product identity (`Windows 9 Performance Edition`, `9.0.0`, `Build 9000`, `x64`)
   - SQLite v1→v2 migrations, preference/desktop/calendar/alarm save & restart persistence
   - SQLite backup & restore with `PRAGMA integrity_check`
   - Localization Persian (`fa-IR`, RTL default) ↔ English (`en-US`, LTR)
   - `PathValidator` security (command injection, reserved device names, Zip-Slip, HTTPS-only updates, `ms-settings:` allowlist)
   - `ScientificCalculatorEngine` (standard precedence, trig/log/factorial/percent, memory registers, divide-by-zero, history)
2. **`tests/FileManager.Tests`** (`FileManagerServiceTests.cs`)
   - Real disk folder/file creation, rename, copy/paste, recursive search, properties, safe deletion
   - `StorageAnalyzer` ranking of largest files, largest folders, old files, and file type distribution
3. **`tests/Update.Tests`** (`UpdateServiceTests.cs`)
   - SemVer + build comparison (`9.0.0` → `9.0.1` → `9.1.0` → `10.0.0`)
   - Unconfigured feed reports `UpdateCheckStatus.NotConfigured` honestly
   - Invalid JSON, wrong product, wrong arch, HTTP URL, and malformed SHA-256 rejection
   - Streaming download + SHA-256 verification + corrupt hash rejection
   - `UpdatePackageApplier` verified ZIP installation & Zip-Slip rejection
4. **`tests/Performance.Tests`** (`PerformanceServiceTests.cs`)
   - CPU/RAM/Disk/GPU snapshot aggregation, 60-sample ring buffer cap, honest `null` GPU temperature when unsupported
   - Protected system process termination refusal (`PID <= 4`, `System`, etc.)
   - Evidence-based recommendations (high RAM, high CPU, low disk, high startup count) with zero synthetic optimization scores

---

## 4. Windows-Host Release Checklist (Pending Execution on Windows x64)

Run `.\scripts\build-release.ps1` on Windows 10/11 x64 (or via GitHub Actions `windows-latest`) to complete and sign off:
- [ ] `dotnet build Windows9Performance.sln -c Release -p:Platform=x64` succeeds with 0 errors
- [ ] All 4 xUnit suites pass (`dotnet test`)
- [ ] `Windows9.App.exe`, `Windows9.Updater.exe`, and all `.dll` runtime files published to `releases\staging\Windows9-Performance-x64\`
- [ ] `releases\Windows9-Performance-Portable-x64.zip` created and verified standalone
- [ ] `releases\Windows9-Performance-Setup-x64.exe` built with Inno Setup 6 and tested (install, launch, restart persistence, uninstall preserving SQLite data)
- [ ] Runtime memory/idle CPU baseline recorded on Release x64 build
