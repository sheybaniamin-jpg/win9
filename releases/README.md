# Releases Directory — Windows 9 Performance Edition 9.0.0 Build 9000 (x64)

## Tracked Release Files
- `update-manifest.example.json` — Documented HTTPS release manifest example for version `9.0.0` Build `9000`.
- `Windows9-Performance-Source-9.0.0.zip` — Complete source archive of Windows 9 Performance Edition `9.0.0`.

## Windows Binary Artifacts (Built on Windows x64)
Running `.\scripts\build-release.ps1` on Windows 10/11 x64 (or via GitHub Actions using `docs/github-actions-build-windows.yml`) populates this folder with:
- `Windows9-Performance-Setup-x64.exe` — Inno Setup 6 per-user x64 installer
- `Windows9-Performance-Portable-x64.zip` — Self-contained portable distribution (`Windows9.App.exe`, `Windows9.Updater.exe`, all `.NET 10` & `Windows App SDK 2.7.0` `.dll` files, and assets)
- `SHA256SUMS.txt` — SHA-256 checksums of all generated release packages
