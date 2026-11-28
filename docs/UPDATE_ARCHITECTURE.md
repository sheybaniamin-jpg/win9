# Software Update Architecture — Windows 9 Performance Edition

## Version Scheme
Initial release: **9.0.0 Build 9000** (`AssemblyVersion=9.0.0.9000`).
- `9.0.1` — Bug fixes
- `9.0.2` — Security and stability fixes
- `9.1.0` — Feature update
- `9.2.0` — Major feature update
- `10.0.0` — Major product release

## Release Manifest Format (`JSON`)
Hosted over HTTPS only (`PathValidator.IsValidHttpsUrl` rejects HTTP):

```json
{
  "product": "Windows 9 Performance Edition",
  "version": "9.0.1",
  "build": 9001,
  "architecture": "x64",
  "channel": "stable",
  "releaseDate": "2026-12-15",
  "minimumSupportedVersion": "9.0.0",
  "downloadUrl": "https://releases.example.com/windows9/9.0.1/Windows9-Performance-Portable-x64.zip",
  "sha256": "<64-char-hex-sha256>",
  "releaseNotesUrl": "https://releases.example.com/windows9/9.0.1/RELEASE_NOTES.md",
  "releaseNotesSummary": "Bug fixes and stability improvements."
}
```

## Security & Rollback Flow
1. **Unconfigured State:** If `UpdateFeedUrl` is blank, `UpdateService.CheckForUpdatesAsync()` returns `UpdateCheckStatus.NotConfigured` and clearly states the update server has not been connected yet. It never invents fake updates.
2. **Manifest Validation:** Verifies exact `product`, `architecture == x64`, valid SemVer + build, valid HTTPS `downloadUrl`, valid 64-character hex `sha256`, release channel matching (`Stable` skips `Beta`), and `minimumSupportedVersion`.
3. **Streaming Download & SHA-256 Verification:** Downloads to `.downloading` temporary file, computes streaming SHA-256 digest, deletes unverified file immediately on mismatch.
4. **Offline Local Package Support:** Users and developers can select a local `.zip` package with optional SHA-256 verification in Settings → Updates.
5. **Atomic Install & Rollback (`Windows9.Updater.exe` + `UpdatePackageApplier`):**
   - Copies updater to temporary runner folder and waits for `Windows9.App.exe` PID to exit.
   - Extracts archive into isolated temp staging directory with strict Zip-Slip path traversal rejection.
   - Backs up existing installation directory before replacing any binary.
   - Replaces application binaries only; `%LocalAppData%\Windows9Performance\Data\windows9.db` is never touched or overwritten.
   - If any exception occurs during file replacement, restores all backed-up binaries automatically and records `RolledBack` in `UpdateHistory`.
   - Relaunches `Windows9.App.exe`.
