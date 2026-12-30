param(
    [Parameter(Mandatory)][ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+$')][string]$Version,
    [Parameter(Mandatory)][string]$SourceDir,
    [string]$OutputDir = "dist"
)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourceDir).Path
if (!(Test-Path "$source\courier-native.exe") -or (Test-Path "$source\Courier.exe")) {
    throw 'Expected a desktop package with courier-native.exe and no launcher.'
}
$output = (New-Item -ItemType Directory -Force -Path $OutputDir).FullName
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$iscc = [IO.Path]::Combine([Environment]::GetFolderPath('ProgramFilesX86'), 'Inno Setup 6', 'ISCC.exe')
if (!(Test-Path $iscc)) { $iscc = (Get-Command ISCC.exe).Source }
$work = (New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid()))).FullName

function Invoke-Setup([string]$Program, [string]$Options) {
    $run = Start-Process -FilePath $Program -ArgumentList "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART $Options" -Wait -PassThru
    if ($run.ExitCode -ne 0) { throw "$Program exited with code $($run.ExitCode)." }
}

try {
    $compile = @('/nologo', '/platform:x64', '/optimize+', '/r:System.Runtime.Serialization.dll',
        '/r:System.Windows.Forms.dll')
    & $csc @compile /main:Tests "/out:$work\Tests.exe" "$PSScriptRoot\Launcher.cs" "$PSScriptRoot\Tests.cs"
    if ($LASTEXITCODE) { throw 'Could not compile the Windows tests.' }
    & "$work\Tests.exe"
    if ($LASTEXITCODE) { throw 'Updater tests failed.' }

    # Use the same paper-plane mark as the native app.
    Add-Type -AssemblyName System.Drawing
    $image = [Drawing.Image]::FromFile("$PSScriptRoot\..\tools\Courier.png")
    $bitmap = [Drawing.Bitmap]::new($image, 64, 64)
    $stream = [IO.File]::Create("$work\Courier.ico")
    try { [Drawing.Icon]::FromHandle($bitmap.GetHicon()).Save($stream) }
    finally { $stream.Dispose(); $bitmap.Dispose(); $image.Dispose() }

    '[assembly: System.Reflection.AssemblyVersion("' + $Version + '")]' | Set-Content -Encoding ascii "$work\Version.cs"
    & $csc @compile /target:winexe "/out:$work\Courier.exe" "/win32icon:$work\Courier.ico" "$PSScriptRoot\Launcher.cs" "$work\Version.cs"
    if ($LASTEXITCODE) { throw 'Could not compile the Windows launcher.' }
    & $iscc /Qp "/DVersion=$Version" "/DWork=$work" "/DAppFiles=$source" "/O$output" "$PSScriptRoot\Courier.iss"
    if ($LASTEXITCODE) { throw 'Inno Setup failed.' }

    # Smoke-test only on the disposable hosted runner, never on a developer's installation.
    if ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted') {
        $setup = "$output\Courier-Setup-x64.exe"
        $app = "$work\Installed Courier"
        $prefs = 'HKCU:\Software\Hubert-Rybak\Courier'
        $menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Courier'
        $options = '/SP- /DIR="' + $app + '"'
        Invoke-Setup $setup $options
        try {
            foreach ($file in @("$app\Courier.exe", "$app\courier-native.exe", "$menu\Courier.lnk",
                    "$menu\Check for updates.lnk", "$menu\Automatic updates.lnk")) {
                if (!(Test-Path -LiteralPath $file)) { throw "Missing installed file $file" }
            }
            $installed = [Reflection.AssemblyName]::GetAssemblyName("$app\Courier.exe").Version.ToString(3)
            if ($installed -ne $Version) { throw 'Launcher version mismatch.' }
            if ((Get-ItemProperty $prefs).AutomaticUpdates -ne 1) { throw 'Automatic checks disabled by default.' }
            Set-ItemProperty $prefs -Name AutomaticUpdates -Value 0

            # Open the installed BloodUI app using Direct3D software rendering.
            $env:BLOOD_UI_FORCE_WARP = '1'
            $run = Start-Process "$app\Courier.exe" -WorkingDirectory $app -PassThru
            if (!$run.WaitForExit(10000) -or $run.ExitCode -ne 0) { throw 'Launcher failed.' }
            $native = $null
            for ($i = 0; $i -lt 100; $i++) {
                $native = Get-Process -Name 'courier-native' -ErrorAction SilentlyContinue |
                    Where-Object { $_.Path -eq "$app\courier-native.exe" } | Select-Object -First 1
                if ($native -and $native.MainWindowHandle -ne 0 -and $native.MainWindowTitle -eq 'Courier') { break }
                Start-Sleep -Milliseconds 200
            }
            if (!$native -or $native.MainWindowTitle -ne 'Courier') { throw 'No Courier window appeared.' }
            Start-Sleep -Seconds 2
            $native.Refresh()
            if ($native.HasExited -or !$native.Responding) { throw 'The Courier window stopped responding.' }
            Write-Host "Verified native window $($native.MainWindowTitle) running as $($native.Path)."
            # Retain the process handle so ExitCode remains available after the window closes.
            $null = $native.Handle
            $close = $native.CloseMainWindow()
            $done = $native.WaitForExit(10000)
            if (!$close -or !$done -or $native.ExitCode -ne 0) {
                throw 'The native app did not close normally.'
            }

            Invoke-Setup $setup $options
            if ((Get-ItemProperty $prefs).AutomaticUpdates -ne 0) { throw 'Upgrade reset the update preference.' }
        } finally {
            Invoke-Setup "$app\unins000.exe" ''
        }
        if ((Test-Path "$app\Courier.exe") -or (Test-Path "$menu\Courier.lnk")) { throw 'Uninstall failed.' }
        Write-Host 'Passed per-user setup, shortcut, launch, reinstall, preference and uninstall checks.'
    }
} finally {
    Remove-Item -LiteralPath $work -Recurse -Force
}
