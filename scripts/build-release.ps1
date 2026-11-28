<#
.SYNOPSIS
    Builds, tests, and packages Windows 9 Performance Edition 9.0.0 Build 9000 (x64).
.DESCRIPTION
    Run on Windows 10/11 x64 with .NET 10 LTS SDK and Inno Setup 6 installed.
    Produces:
      - releases\Windows9-Performance-Portable-x64.zip
      - releases\Windows9-Performance-Setup-x64.exe
      - releases\Windows9-Performance-Source-9.0.0.zip
      - releases\SHA256SUMS.txt
#>
[CmdletBinding()]
param(
    [switch]$SkipTests,
    [switch]$SkipInstaller
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$SlnPath = Join-Path $RepoRoot 'Windows9Performance.sln'
$ReleasesDir = Join-Path $RepoRoot 'releases'
$StagingDir = Join-Path $ReleasesDir 'staging\Windows9-Performance-x64'
$PortableZip = Join-Path $ReleasesDir 'Windows9-Performance-Portable-x64.zip'
$SetupExe = Join-Path $ReleasesDir 'Windows9-Performance-Setup-x64.exe'
$SourceZip = Join-Path $ReleasesDir 'Windows9-Performance-Source-9.0.0.zip'
$InnoScript = Join-Path $RepoRoot 'installer\Windows9Performance.iss'

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " Windows 9 Performance Edition 9.0.0 Build 9000 (x64) Build " -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

if (-not $IsWindows -and $env:OS -ne 'Windows_NT') {
    throw "WinUI 3 + Windows App SDK 2.7.0 x64 builds require a Windows x64 host."
}

$dotnetVersion = & dotnet --version
Write-Host "[1/7] Detected .NET SDK: $dotnetVersion"

Write-Host "[2/7] Restoring NuGet dependencies..."
& dotnet restore $SlnPath -p:Platform=x64
if ($LASTEXITCODE -ne 0) { throw "dotnet restore failed." }

Write-Host "[3/7] Building Release|x64 solution..."
& dotnet build $SlnPath -c Release -p:Platform=x64 --no-restore
if ($LASTEXITCODE -ne 0) { throw "dotnet build failed." }

if (-not $SkipTests) {
    Write-Host "[4/7] Running all 4 xUnit test suites..."
    $testProjects = @(
        'tests\Core.Tests\Core.Tests.csproj',
        'tests\FileManager.Tests\FileManager.Tests.csproj',
        'tests\Update.Tests\Update.Tests.csproj',
        'tests\Performance.Tests\Performance.Tests.csproj'
    )
    foreach ($proj in $testProjects) {
        $fullProj = Join-Path $RepoRoot $proj
        Write-Host "  -> Testing $proj"
        & dotnet test $fullProj -c Release -p:Platform=x64 --no-build --verbosity normal
        if ($LASTEXITCODE -ne 0) { throw "Tests failed in $proj" }
    }
}

Write-Host "[5/7] Publishing self-contained x64 App and Updater..."
if (Test-Path $StagingDir) { Remove-Item $StagingDir -Recurse -Force }
New-Item -ItemType Directory -Path $StagingDir -Force | Out-Null

& dotnet publish (Join-Path $RepoRoot 'src\Windows9.App\Windows9.App.csproj') `
    -c Release -r win-x64 --self-contained true `
    -p:Platform=x64 `
    -p:WindowsPackageType=None `
    -p:WindowsAppSDKSelfContained=true `
    -p:PublishSingleFile=false `
    -p:PublishTrimmed=false `
    -o $StagingDir
if ($LASTEXITCODE -ne 0) { throw "dotnet publish Windows9.App failed." }

$UpdaterTemp = Join-Path $ReleasesDir 'staging\updater-temp'
if (Test-Path $UpdaterTemp) { Remove-Item $UpdaterTemp -Recurse -Force }
& dotnet publish (Join-Path $RepoRoot 'src\Windows9.Updater\Windows9.Updater.csproj') `
    -c Release -r win-x64 --self-contained true `
    -p:Platform=x64 `
    -p:PublishSingleFile=false `
    -p:PublishTrimmed=false `
    -o $UpdaterTemp
if ($LASTEXITCODE -ne 0) { throw "dotnet publish Windows9.Updater failed." }

Copy-Item (Join-Path $UpdaterTemp 'Windows9.Updater*') $StagingDir -Force
Remove-Item $UpdaterTemp -Recurse -Force

# Verify expected executables & core DLLs exist
foreach ($requiredFile in @('Windows9.App.exe', 'Windows9.Updater.exe', 'Windows9.Core.dll', 'Windows9.Platform.dll', 'Windows9.Services.dll')) {
    if (-not (Test-Path (Join-Path $StagingDir $requiredFile))) {
        throw "Missing expected release binary: $requiredFile"
    }
}

Write-Host "[6/7] Packaging Portable ZIP ($PortableZip)..."
if (Test-Path $PortableZip) { Remove-Item $PortableZip -Force }
Compress-Archive -Path (Join-Path $StagingDir '*') -DestinationPath $PortableZip -CompressionLevel Optimal

if (-not $SkipInstaller) {
    Write-Host "[7/7] Compiling Inno Setup x64 Installer ($SetupExe)..."
    $iscc = Get-Command iscc -ErrorAction SilentlyContinue
    if (-not $iscc) {
        $candidates = @(
            "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
            "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
            "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
        )
        $found = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
        if ($found) { $iscc = Get-Item $found }
    }

    if (-not $iscc) {
        throw "Inno Setup 6 (ISCC.exe) not found. Install via: winget install JRSoftware.InnoSetup"
    }

    & $iscc.FullName $InnoScript
    if ($LASTEXITCODE -ne 0) { throw "Inno Setup compilation failed." }
}

# Generate SHA-256 checksums
$checksumFile = Join-Path $ReleasesDir 'SHA256SUMS.txt'
$checksumLines = @()
foreach ($artifact in @($SetupExe, $PortableZip, $SourceZip)) {
    if (Test-Path $artifact) {
        $hash = (Get-FileHash $artifact -Algorithm SHA256).Hash.ToLowerInvariant()
        $checksumLines += "$hash  $(Split-Path $artifact -Leaf)"
    }
}
Set-Content -Path $checksumFile -Value $checksumLines -Encoding UTF8

Write-Host ""
Write-Host "BUILD COMPLETE!" -ForegroundColor Green
Write-Host "  Staging EXE/DLLs : $StagingDir"
Write-Host "  Portable ZIP     : $PortableZip"
if (Test-Path $SetupExe) { Write-Host "  Setup Installer  : $SetupExe" }
Write-Host "  SHA-256 Sums     : $checksumFile"
