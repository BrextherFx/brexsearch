#define MyAppName "BrexSearch"
#define MyAppVersion "1.0.36"
#define MyAppPublisher "BrexSearch Contributors"
#define MyAppExeName "BrexSearch.exe"
#define MyAppProgId "BrexSearchHTML"

[Setup]
AppId={{8D6E4A29-9F1B-4C7A-B10E-2A7742B8F022}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL=https://github.com/BrextherFx/brexsearch
AppSupportURL=https://github.com/BrextherFx/brexsearch/releases
VersionInfoVersion={#MyAppVersion}.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} Web Browser Setup
VersionInfoTextVersion={#MyAppVersion}
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}
VersionInfoCopyright=Copyright (c) 2026 BrexSearch Contributors
VersionInfoOriginalFileName=BrexSearchSetup-{#MyAppVersion}-win-x64.exe
DefaultDirName={localappdata}\Programs\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
UsePreviousPrivileges=no
CloseApplications=yes
CloseApplicationsFilter=*.exe
RestartApplications=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=BrexSearchSetup-{#MyAppVersion}-win-x64
SetupIconFile=..\assets\icons\Search.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=none
SolidCompression=no
WizardStyle=modern dynamic
MinVersion=10.0.17763
#ifdef SignToolCmd
SignedUninstaller=yes
SignTool={#SignToolCmd}
#endif

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\target\release\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\{#MyAppExeName}"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Classes\{#MyAppProgId}"; ValueType: string; ValueName: ""; ValueData: "BrexSearch Web Document"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\{#MyAppProgId}\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"",0"
Root: HKCU; Subkey: "Software\Classes\{#MyAppProgId}\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch"; ValueType: string; ValueName: ""; ValueData: "BrexSearch"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "BrexSearch"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "Fast, private Space-based native Rust browser"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities"; ValueType: string; ValueName: "ApplicationIcon"; ValueData: """{app}\{#MyAppExeName}"",0"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities\URLAssociations"; ValueType: string; ValueName: "http"; ValueData: "{#MyAppProgId}"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities\URLAssociations"; ValueType: string; ValueName: "https"; ValueData: "{#MyAppProgId}"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities\URLAssociations"; ValueType: string; ValueName: "mailto"; ValueData: "{#MyAppProgId}"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities\FileAssociations"; ValueType: string; ValueName: ".html"; ValueData: "{#MyAppProgId}"
Root: HKCU; Subkey: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities\FileAssociations"; ValueType: string; ValueName: ".htm"; ValueData: "{#MyAppProgId}"
Root: HKCU; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "BrexSearch"; ValueData: "Software\Clients\StartMenuInternet\BrexSearch\Capabilities"; Flags: uninsdeletevalue

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
Filename: "{app}\{#MyAppExeName}"; Check: ShouldRelaunchAfterSilent; Flags: nowait runasoriginaluser

[Code]
function ShouldRelaunchAfterSilent: Boolean;
begin
  Result := (ExpandConstant('{param:RELAUNCH|0}') = '1');
end;
