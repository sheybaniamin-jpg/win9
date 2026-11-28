; Windows 9 Performance Edition — Inno Setup 6 x64 Per-User Installer
; Official Identity: Windows 9 Performance Edition 9.0.0 Build 9000 (x64)

#define MyAppName "Windows 9 Performance Edition"
#define MyAppShortName "Windows 9"
#define MyAppVersion "9.0.0"
#define MyAppBuild "9000"
#define MyAppFullVersion "9.0.0.9000"
#define MyAppPublisher "Windows 9 Performance Project"
#define MyAppExeName "Windows9.App.exe"
#define StagingDir "..\releases\staging\Windows9-Performance-x64"

[Setup]
AppId={{8E6F2D94-9000-4E90-9A09-090009000900}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion} (Build {#MyAppBuild})
AppPublisher={#MyAppPublisher}
VersionInfoVersion={#MyAppFullVersion}
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}
VersionInfoDescription={#MyAppName} Setup (x64)
DefaultDirName={localappdata}\Windows9Performance\App
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\releases
OutputBaseFilename=Windows9-Performance-Setup-x64
SetupIconFile=..\assets\icon\windows9.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName} {#MyAppVersion}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
MinVersion=10.0.19041

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut for Windows 9 Performance Edition"; GroupDescription: "Additional shortcuts:"

[Files]
; All self-contained x64 EXE, Windows App SDK 2.7.0 runtime DLLs, .NET 10 runtime DLLs, Updater, and Assets
Source: "{#StagingDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Assets\windows9.ico"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{userdesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\Assets\windows9.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; Keep {localappdata}\Windows9Performance\Data intact by default so user SQLite settings survive reinstalls/upgrades.
Type: filesandordirs; Name: "{app}"
