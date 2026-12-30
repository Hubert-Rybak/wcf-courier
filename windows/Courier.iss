; Build with windows/build.ps1. Keep AppId stable so updates reuse the same installation.
[Setup]
AppId=HubertRybak.WCFCourier
AppName=Courier
AppVersion={#Version}
AppPublisher=Hubert Rybak
AppPublisherURL=https://github.com/Hubert-Rybak/wcf-courier
AppUpdatesURL=https://github.com/Hubert-Rybak/wcf-courier/releases
VersionInfoVersion={#Version}.0
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DefaultDirName={localappdata}\Programs\Courier
DefaultGroupName=Courier
DisableProgramGroupPage=yes
UninstallDisplayIcon={app}\Courier.exe
WizardStyle=modern
SetupIconFile={#Work}\Courier.ico
OutputBaseFilename=Courier-Setup-x64
Compression=lzma2
SolidCompression=yes
RestartApplications=no

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#Work}\Courier.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#AppFiles}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\Courier"; Filename: "{app}\Courier.exe"; WorkingDir: "{app}"
Name: "{group}\Check for updates"; Filename: "{app}\Courier.exe"; Parameters: "--check-updates"; WorkingDir: "{app}"
Name: "{group}\Automatic updates"; Filename: "{app}\Courier.exe"; Parameters: "--update-settings"; WorkingDir: "{app}"
Name: "{userdesktop}\Courier"; Filename: "{app}\Courier.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Courier.exe"; WorkingDir: "{app}"; Description: "Launch Courier"; Flags: postinstall nowait skipifsilent

[Registry]
Root: HKCU; Subkey: "Software\Hubert-Rybak\Courier"; ValueName: "AutomaticUpdates"; ValueType: dword; ValueData: "1"; Flags: createvalueifdoesntexist uninsdeletevalue uninsdeletekeyifempty

[UninstallDelete]
Type: files; Name: "{localappdata}\Courier\Updates\Courier-Setup-x64.exe"
Type: dirifempty; Name: "{localappdata}\Courier\Updates"

[Code]
function InitializeSetup(): Boolean;
begin
  Result := IsDotNetInstalled(net48, 0);
  if not Result then
    SuppressibleMsgBox('Please install .NET Framework 4.8 or later and run Courier Setup again.', mbCriticalError, MB_OK, IDOK);
end;
