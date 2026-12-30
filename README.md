<h1 align="center">
  <img src="tools/Courier.png" width="38" height="38" alt="" align="absmiddle">
  Courier
</h1>

<p align="center">
  <strong>A native desktop client for testing WCF and SOAP services.</strong><br>
  Import a WSDL, send an envelope, and read the reply or fault in the same window.
</p>

<p align="center">
  <a href="https://github.com/Hubert-Rybak/wcf-courier/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Hubert-Rybak/wcf-courier?color=eb5b2b&amp;label=release"></a>
  <a href="https://github.com/Hubert-Rybak/wcf-courier/actions/workflows/release.yml"><img alt="Release builds" src="https://img.shields.io/github/actions/workflow/status/Hubert-Rybak/wcf-courier/release.yml?event=release&amp;label=build"></a>
  <a href="https://blood-lang.org/"><img alt="Built with Blood" src="https://img.shields.io/badge/built%20with-Blood-a02e3a"></a>
  <a href="https://blood-ui.com/"><img alt="Native UI by BloodUI" src="https://img.shields.io/badge/desktop-BloodUI-25272e"></a>
</p>

<p align="center">
  <a href="#download"><strong>Download</strong></a> ·
  <a href="https://github.com/Hubert-Rybak/wcf-courier/blob/master/docs/film.mp4">Watch demo (24s)</a> ·
  <a href="#import-a-wsdl">WSDL import</a> ·
  <a href="#compatibility">Compatibility</a> ·
  <a href="#contributing">Contributing</a>
</p>

![Courier showing an editable GetCustomer envelope above the formatted response for Alex Morgan](docs/Courier-desktop.png)

## Download

Courier opens directly in a [BloodUI](https://blood-ui.com/) window. The editor, WSDL importer, and sample services run in one native app. External HTTP requests use `curl` on your system.

| Platform | Install |
| --- | --- |
| [**Windows x64 installer**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-Setup-x64.exe) | Run `Courier-Setup-x64.exe` and open **Courier** from Start. Installs for your Windows account. |
| [**Linux x64 ZIP**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-linux-x64.zip) | Extract the whole archive and run `./courier` inside the `Courier` folder. Keep `libwgpu_native.so` beside the executable. |
| [**macOS 15+ universal ZIP**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-macos-universal.zip) | Extract the archive and drag `Courier.app` to Applications. Supports Apple silicon and Intel. |

[Release notes](https://github.com/Hubert-Rybak/wcf-courier/releases/latest) · [SHA-256 checksums](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/SHA256SUMS.txt) · [Build from source](CONTRIBUTING.md#build-from-source)

### Windows updates

Courier checks GitHub Releases on startup. When a newer stable release is available, you can approve the download and continue working. After you close Courier, the updater verifies the installer size and SHA-256 digest against GitHub's release record and installs the update.

Use **Start → Courier → Check for updates** to check manually or **Automatic updates** to turn startup checks on or off.

<details>
<summary><strong>System requirements and download verification</strong></summary>

- **Windows 10 or 11** requires .NET Framework 4.8 or later for the small update launcher. The installer is unsigned, so SmartScreen may show a warning. If Windows reports a missing `VCRUNTIME140.dll`, install Microsoft's [x64 Visual C++ Redistributable](https://aka.ms/vs/17/release/vc_redist.x64.exe).
- **Linux** requires an X11 or Wayland desktop with Vulkan support. The release build runs on Ubuntu 24.04 with Mesa. Use `ldd ./courier` to identify missing shared libraries.
- **macOS** packages use an ad hoc signature and have no Apple notarization. Gatekeeper may block the first launch.

Compare the SHA-256 hash of your download with the digest beside the matching GitHub release asset.

| Platform | Command |
| --- | --- |
| Windows (PowerShell) | `Get-FileHash .\Courier-Setup-x64.exe -Algorithm SHA256` |
| Linux | `sha256sum Courier-linux-x64.zip` |
| macOS | `shasum -a 256 Courier-macos-universal.zip` |

</details>

## Try a request offline

Start with **CustomerService → GetCustomer**. The first launch shows the sample request and its response for Alex Morgan. Nine operations across three services are available offline.

1. In **Body**, change `<customerId>1042</customerId>` to `<customerId>1043</customerId>` and click **Send**. The response is `200 OK` with the name **Jordan Lee**.
2. Change the ID to `0` and send again. The service returns HTTP 500 and the SOAP fault `customerId must be a positive integer.`
3. Choose **History** to revisit either exchange. If you have unsaved edits, save them or repeat your selection to discard them.

<p align="center">
  <a href="https://github.com/Hubert-Rybak/wcf-courier/blob/master/docs/film.mp4"><img src="docs/film.jpg" width="610" alt="Watch the 24-second native Courier walkthrough"></a><br>
  <a href="https://github.com/Hubert-Rybak/wcf-courier/raw/refs/heads/master/docs/film.mp4">Download the demo video (MP4)</a>
</p>

## Import a WSDL

Choose **Import WSDL → URL** and enter a service address. Courier appends `?wsdl` to a bare `.svc` URL. You can try the built-in example by clicking its address in the dialog.

```text
http://courier.localhost/CustomerService.svc?wsdl
```

Click **Import** and select an operation in **Collections**. Courier fills in the endpoint, SOAP version, action, and request envelope. Review the generated values before sending, especially for operations that change data.

- **Local metadata** — Enter one full WSDL or XSD path per line under **Files**. Use **Paste XML** for a self-contained document. Both options work offline.
- **Linked schemas** — URL imports follow links on the original scheme, host, and port. Try `?singleWsdl` if WCF publishes schemas on another host.
- **Existing envelope** — Click **New request**, select the SOAP version, and enter the action URI without quotes. Courier sets `SOAPAction` for SOAP 1.1 and the `action` parameter of `Content-Type` for SOAP 1.2.

## Working with requests

Use **Format XML** to indent a request. Switch the reply between **Pretty**, **Raw**, and **Headers**. **Full** expands the response, and **Copy** or **Export** takes the current view. For long lines, hold Shift while scrolling. The status bar controls indentation and timeout.

**Save** stores requests in local collections. Change the request or collection name to save a copy. **History** keeps up to 50 recent exchanges in memory for the current session.

<details>
<summary><strong>Keyboard shortcuts</strong></summary>

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Send | Ctrl + Enter | ⌘ + Enter |
| Save to a collection | Ctrl + S | ⌘ + S |
| Import WSDL | Ctrl + I | ⌘ + I |
| Format XML | Alt + Shift + F | ⌥ + Shift + F |
| New request | Ctrl + N | ⌘ + N |
| Search collections or history | Ctrl + F | ⌘ + F |

</details>

### Credentials and storage

Set HTTP Basic or Bearer credentials under **Auth** and custom HTTP headers under **Headers**. Use HTTPS for credentials. Collections live in `%LOCALAPPDATA%\.courier.json` on Windows and `~/.courier.json` on Linux and macOS. Collections from 1.0 browser storage stay in that browser profile.

> [!IMPORTANT]
> Courier excludes **Auth** fields and common credential headers when saving requests. URLs, XML, and other custom headers are saved as plain text. Review them for secrets before saving or sharing.

## Compatibility

Courier supports **SOAP 1.1 and 1.2 over HTTP and HTTPS**. The native app has been tested with WCF `BasicHttpBinding` and a text-encoded SOAP 1.2 `CustomBinding` on Mono 6.12.

| Area | Behavior |
| --- | --- |
| WSDL 1.1 | Uses the first HTTP(S) SOAP port and generates examples for common document/literal contracts. Repeated elements get one example. Choices use the first branch. |
| Metadata | URL imports use unauthenticated GET requests, up to 32 documents and 16 MiB total. |
| Transport | One request at a time. Choose 10, 30, 60 or 120 seconds for the timeout. Redirects are displayed without following them. |
| Responses | Up to 8 MiB of UTF-8 text, including HTTP error bodies. |

Edit SOAP headers directly in the envelope. Courier doesn't generate WS-Addressing or WS-Security headers. Windows integrated authentication, MTOM, binary encoding, and `net.tcp` are unsupported.

## Contributing

Found a contract that imports incorrectly? [Open an issue](https://github.com/Hubert-Rybak/wcf-courier/issues/new) with a minimal, anonymized WSDL or XML example and the result you expected.

The [contribution guide](CONTRIBUTING.md) covers the [Blood](https://blood-lang.org/) toolchain, native graphics dependencies, [tests](CONTRIBUTING.md#run-the-tests), and release builds.
