using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Windows9.Core.Models;
using Windows9.Core.Services;
using Windows9.Core.Services.Database;
using Windows9.Core.Utilities;
using Windows9.Services.Updates;
using Xunit;

namespace Update.Tests;

public sealed class UpdateServiceTests : IDisposable
{
    private readonly string _tempDir;
    private readonly SettingsService _settings;

    public UpdateServiceTests()
    {
        _tempDir = Path.Combine(Path.GetTempPath(), $"win9-upd-tests-{Guid.NewGuid():N}");
        Directory.CreateDirectory(_tempDir);
        var db = new SqliteDatabaseService(Path.Combine(_tempDir, "update-test.db"));
        _settings = new SettingsService(db);
    }

    public void Dispose()
    {
        try
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            if (Directory.Exists(_tempDir)) Directory.Delete(_tempDir, recursive: true);
        }
        catch { }
    }

    [Theory]
    [InlineData("9.0.0", 9000, "9.0.1", 9001, true)]
    [InlineData("9.0.0", 9000, "9.1.0", 9100, true)]
    [InlineData("9.0.0", 9000, "10.0.0", 10000, true)]
    [InlineData("9.0.0", 9000, "9.0.0", 9000, false)]
    [InlineData("9.1.0", 9100, "9.0.2", 9002, false)]
    public void VersionComparer_ComparesSemVerAndBuildsAccurately(string cur, int curBuild, string cand, int candBuild, bool expectedNewer)
    {
        Assert.Equal(expectedNewer, VersionComparer.IsNewerVersion(cur, curBuild, cand, candBuild));
    }

    [Fact]
    public async Task CheckForUpdates_WhenFeedUnconfigured_ReportsNotConfiguredHonesty()
    {
        await _settings.LoadAsync();
        _settings.Current.UpdateFeedUrl = string.Empty;
        await _settings.SavePreferencesAsync(_settings.Current);

        var service = new UpdateService(_settings);
        var result = await service.CheckForUpdatesAsync();

        Assert.Equal(UpdateCheckStatus.NotConfigured, result.Status);
        Assert.Null(result.Manifest);
    }

    [Fact]
    public async Task ParseManifest_RejectsInvalidProductArchHttpAndBadSha()
    {
        var service = new UpdateService(_settings);

        var (okJson, _, _) = await service.ParseAndValidateManifestAsync("{not-json");
        Assert.False(okJson);

        var badProductJson = """
        {
          "product": "Windows 11 Fake",
          "version": "9.0.1",
          "build": 9001,
          "architecture": "x64",
          "downloadUrl": "https://updates.example.com/pkg.zip",
          "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
        }
        """;
        var (okProd, _, _) = await service.ParseAndValidateManifestAsync(badProductJson);
        Assert.False(okProd);

        var httpUrlJson = """
        {
          "product": "Windows 9 Performance Edition",
          "version": "9.0.1",
          "build": 9001,
          "architecture": "x64",
          "downloadUrl": "http://insecure.example.com/pkg.zip",
          "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
        }
        """;
        var (okHttp, _, _) = await service.ParseAndValidateManifestAsync(httpUrlJson);
        Assert.False(okHttp);
    }

    [Fact]
    public async Task CheckAndDownload_HandlesAvailableUpdateShaVerificationAndFailure()
    {
        await _settings.LoadAsync();
        _settings.Current.UpdateFeedUrl = "https://updates.example.com/manifest.json";
        await _settings.SavePreferencesAsync(_settings.Current);

        var payloadBytes = Encoding.UTF8.GetBytes("mock-update-zip-payload");
        var validSha = Convert.ToHexString(SHA256.HashData(payloadBytes)).ToLowerInvariant();

        var manifestJson = $$"""
        {
          "product": "Windows 9 Performance Edition",
          "version": "9.0.1",
          "build": 9001,
          "architecture": "x64",
          "channel": "stable",
          "releaseDate": "2026-12-15",
          "minimumSupportedVersion": "9.0.0",
          "downloadUrl": "https://updates.example.com/Windows9-9.0.1-x64.zip",
          "sha256": "{{validSha}}",
          "releaseNotesUrl": "https://updates.example.com/notes-9.0.1.md"
        }
        """;

        var http = new HttpClient(new StubHttpHandler(req =>
        {
            if (req.RequestUri!.AbsolutePath.EndsWith("manifest.json"))
                return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(manifestJson, Encoding.UTF8, "application/json") };
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(payloadBytes) };
        }));

        var service = new UpdateService(_settings, http);
        var check = await service.CheckForUpdatesAsync();
        Assert.Equal(UpdateCheckStatus.UpdateAvailable, check.Status);
        Assert.NotNull(check.Manifest);

        var (okDl, localPath, _) = await service.DownloadAndVerifyUpdateAsync(check.Manifest!);
        Assert.True(okDl);
        Assert.True(File.Exists(localPath));

        // Corrupt hash check must fail
        var (okBadHash, _, _) = await service.VerifyFileSha256Async(localPath!, new string('0', 64));
        Assert.False(okBadHash);
    }

    [Fact]
    public async Task UpdatePackageApplier_AppliesVerifiedZipAndBlocksZipSlip()
    {
        var targetInstallDir = Path.Combine(_tempDir, "InstalledApp");
        Directory.CreateDirectory(targetInstallDir);
        await File.WriteAllTextAsync(Path.Combine(targetInstallDir, "version.txt"), "9.0.0");

        var pkgPath = Path.Combine(_tempDir, "patch-9.0.1.zip");
        using (var zip = ZipFile.Open(pkgPath, ZipArchiveMode.Create))
        {
            var entry = zip.CreateEntry("version.txt");
            await using var w = new StreamWriter(entry.Open());
            await w.WriteAsync("9.0.1");
        }

        var sha = Convert.ToHexString(SHA256.HashData(await File.ReadAllBytesAsync(pkgPath))).ToLowerInvariant();
        var applier = new UpdatePackageApplier();
        var applyRes = await applier.ApplyPackageWithRollbackAsync(pkgPath, sha, targetInstallDir);

        Assert.True(applyRes.Success);
        Assert.Equal("9.0.1", await File.ReadAllTextAsync(Path.Combine(targetInstallDir, "version.txt")));

        // Zip-Slip attack test
        var evilZip = Path.Combine(_tempDir, "evil.zip");
        using (var zip = ZipFile.Open(evilZip, ZipArchiveMode.Create))
        {
            var entry = zip.CreateEntry("../../escaped.dll");
            await using var w = new StreamWriter(entry.Open());
            await w.WriteAsync("evil");
        }

        var evilRes = await applier.ApplyPackageWithRollbackAsync(evilZip, null, targetInstallDir);
        Assert.False(evilRes.Success);
    }

    private sealed class StubHttpHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(responder(request));
    }
}
