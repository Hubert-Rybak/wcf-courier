# Contributing to Courier

A small WCF contract that reproduces a bug is a useful contribution. [Open an issue](https://github.com/Hubert-Rybak/wcf-courier/issues/new) with your Courier version, operating system, steps to reproduce, and expected and actual results.

- For an import problem, share a minimal WSDL and any required XSDs. Mention whether you imported from a URL, files, or pasted XML.
- For a failed call, include the WCF binding, SOAP version, action, HTTP status, and a short fault or request body.
- For an editor problem, try a built-in request such as **CustomerService → GetCustomer**.

Replace real data with fictional values. Remove credentials, cookies, internal addresses, and personal information from files and screenshots before posting.

## Build from source

Courier uses [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25) and [BloodUI](https://github.com/Mail-0/BloodUI). Extract the SDK for your platform and add its directory to `PATH` (the `bin` subdirectory on Windows). Keep the SDK files together. Install Git and make sure `curl` is available for external SOAP calls.

```sh
git clone -c core.autocrlf=false https://github.com/Hubert-Rybak/wcf-courier.git
cd wcf-courier
blood --version
blood pkg fetch
```

Run the following commands from the repository root for your platform.

### Linux x64

Use an X11 or Wayland desktop with a Vulkan driver. On Ubuntu 24.04, install the build dependencies and Mesa drivers.

```sh
sudo apt-get update
sudo apt-get install clang-19 lld-19 binutils curl unzip libxcb1-dev \
  libxcb-render0-dev libxcb-randr0-dev libwayland-dev libxkbcommon-dev \
  libfontconfig-dev libharfbuzz-dev libfreetype-dev libvulkan-dev \
  mesa-vulkan-drivers fonts-dejavu-core
tools/build-linux.sh --test
./courier
```

The [build script](tools/build-linux.sh) downloads and verifies wgpu-native v29.0.1.1. Its [Clang wrapper](tools/linux-clang) sets the executable's library search path to `$ORIGIN`. Keep `libwgpu_native.so` beside `courier` if you move it. Run `ldd ./courier` to check for missing libraries.

Use `tools/build-linux.sh` for a rebuild. Include `--test` to give temporary test binaries their own path to `dist/wgpu/lib`.

### Windows x64

Install Visual Studio Build Tools with **Desktop development with C++**, the Windows SDK, and LLVM with `clang.exe` and `lld-link.exe`. From an x64 Developer PowerShell, run these commands to open the native app directly.

```powershell
$env:BLOOD_CPU = 'x86-64'
blood --frozen build -o courier-native.exe
.\courier-native.exe
```

The [Windows launcher](windows/Launcher.cs) handles updates in installed copies. Running `courier-native.exe` directly skips update checks.

### macOS

Use an Apple silicon Mac running macOS 15 or later with Xcode Command Line Tools 16.3 or newer. The [build script](tools/build-macos.sh) compiles both Apple silicon and Intel versions, combines them with `lipo`, and applies an ad hoc signature.

```sh
tools/build-macos.sh
./courier
```

## Run the tests

Run `blood check` and `blood lint` after edits. On Windows and macOS, run `blood --frozen test --engine native`. On Linux, use `tools/build-linux.sh --test`.

The [desktop smoke tests](tests/desktop-core.mjs) require Node.js 22 or newer and curl. They run the compiled binary over standard input and output and start a temporary SOAP service on loopback. They exercise WSDL discovery, linked schemas, XML formatting, and fault handling.

```sh
node tests/desktop-core.mjs ./courier
```

On Windows, pass `./courier-native.exe` instead. To check the window manually, send **GetCustomer** with ID `1043` and verify the response contains **Jordan Lee**. Try ID `0` to inspect a SOAP fault.

## Where to make a change

| Area | Source |
| --- | --- |
| Native window and input | [app.blood](app.blood), [editor.blood](editor.blood) |
| Workspace, layout, and rendering | [desk.blood](desk.blood), [layout.blood](layout.blood), [drawing.blood](drawing.blood) |
| Saved requests and authentication | [library.blood](library.blood) |
| WSDL discovery and SOAP calls | [main.blood](main.blood), [wsdl.blood](wsdl.blood), [transport.blood](transport.blood) |
| XML formatting and offline services | [format.blood](format.blood), [demo.blood](demo.blood) |

For a fix, add a regression test near the affected code. In your pull request, describe the user-visible change and the checks you ran. Include a screenshot for layout changes.

## Package a build

Set `BLOOD_SDK` to the directory containing the extracted SDK's `LICENSE` and `THIRD-PARTY-NOTICES.md`. Build the app first. Packages appear under `dist/`.

- **Linux** — `python3 tools/package.py linux-x64 "$BLOOD_SDK"`
- **macOS** — `tools/package-macos.sh "$BLOOD_SDK"`

For the **Windows installer**, install Python 3, Inno Setup 6, and the .NET Framework 4.x compiler. In PowerShell, set `$env:BLOOD_SDK` to the SDK root and use the version from [package.blood](package.blood).

```powershell
python tools/package.py windows-x64 "$env:BLOOD_SDK"
./windows/build.ps1 -Version 1.1.0 -SourceDir dist/Courier -OutputDir dist
```

The [installer build](windows/build.ps1) runs updater tests locally. On a GitHub-hosted runner it also checks installation, shortcuts, launcher behavior, preference retention across upgrades, and uninstallation.

## Release builds

Publishing a GitHub Release triggers [Release downloads](.github/workflows/release.yml) on Ubuntu, Windows, and macOS. [Blood emits native objects for both Mac architectures on Ubuntu](tools/macos-ir.sh). Xcode on the Intel Mac runner builds the native window host, links both slices, and verifies the signed universal bundle. Each platform uploads its tested package as soon as it finishes. Linux also opens the extracted app in Xvfb with software Vulkan. Once all jobs pass, the workflow attaches `SHA256SUMS.txt`.

To test a branch, choose **Actions → Release downloads → Run workflow**. Manual runs keep their artifacts for seven days and leave published releases unchanged.
