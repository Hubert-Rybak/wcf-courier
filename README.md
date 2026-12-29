<h1 align="center">
  <img src="https://raw.githubusercontent.com/Hubert-Rybak/wcf-courier/master/web/logo.svg" width="36" height="36" alt="" align="absmiddle">
  Courier
</h1>

<p align="center">
  <strong>A local SOAP client for Windows Communication Foundation (WCF).</strong><br>
  Import a WSDL, edit XML, and inspect SOAP faults without writing a .NET client.
</p>

<p align="center">
  <a href="https://github.com/Hubert-Rybak/wcf-courier/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Hubert-Rybak/wcf-courier?color=eb5b2b&amp;label=release"></a>
  <a href="https://github.com/Hubert-Rybak/wcf-courier/actions/workflows/release.yml"><img alt="Release builds" src="https://img.shields.io/github/actions/workflow/status/Hubert-Rybak/wcf-courier/release.yml?event=release&amp;label=build"></a>
  <a href="https://blood-lang.org/"><img alt="Built with Blood" src="https://img.shields.io/badge/built%20with-Blood-a02e3a"></a>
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

Courier runs a small server on your computer. The browser interface, XML editor, and fonts ship in the ZIP. You don't need an account, the .NET SDK, Blood, or Node.js.

| Download ZIP | Launch after extracting all files |
| --- | --- |
| [**Windows x64**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-windows-x64.zip) · Windows 10 or 11 | Double-click `Start Courier.cmd` |
| [**Linux x64**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-linux-x64.zip) · glibc 2.34+ | Run `./start.sh` in the `Courier` folder |
| [**macOS 15+**](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-macos-universal.zip) · Apple silicon or Intel | Double-click `Start Courier.command` |

Open **[localhost:3000](http://localhost:3000)** and keep the terminal open. Press <kbd>Ctrl</kbd> + <kbd>C</kbd> in the terminal to stop Courier. External requests use `curl` from your `PATH` (8.4 or newer recommended).

[Release notes](https://github.com/Hubert-Rybak/wcf-courier/releases/latest) · [SHA-256 checksums](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/SHA256SUMS.txt)

<details>
<summary><strong>Verify a download or troubleshoot startup</strong></summary>

Compare the hash of your ZIP with the matching line in `SHA256SUMS.txt`. Run the command for your platform in the download folder.

| Platform | Command |
| --- | --- |
| Windows (PowerShell) | `Get-FileHash .\Courier-windows-x64.zip -Algorithm SHA256` |
| Linux | `sha256sum Courier-linux-x64.zip` |
| macOS | `shasum -a 256 Courier-macos-universal.zip` |

- **Windows** may flag the unsigned executable. If `VCRUNTIME140.dll` is missing, install the [Microsoft Visual C++ x64 Redistributable](https://aka.ms/vs/17/release/vc_redist.x64.exe).
- **macOS** may block the first launch. The universal binary has an ad hoc signature and no Apple notarization. Both architectures are checked during the build. The 1.0.0 package hasn't been tested on a Mac.
- **Port 3000 in use?** Set `COURIER_PORT` before starting Courier and open the address it prints. On Linux or macOS, run `COURIER_PORT=3100 ./courier` from the extracted folder.

</details>

## Try a request offline

Courier includes nine operations across three sample services. On first launch, **CustomerService → GetCustomer** shows a reply for Alex Morgan.

1. In **Body**, change `<customerId>1042</customerId>` to `<customerId>1043</customerId>` and click **Send**. The response is `200 OK` with the name **Jordan Lee**.
2. Change the ID to `0` and send again. Courier keeps the `500 Internal Server Error` response and shows the SOAP fault `customerId must be a positive integer.`
3. Open **History** to revisit either exchange. Switch between **Pretty**, **Raw**, and **Headers** to inspect the XML and HTTP details.

[Download the demo video](https://github.com/Hubert-Rybak/wcf-courier/raw/refs/heads/master/docs/film.mp4) · [View the mobile layout](docs/Courier-mobile.png)

## Import a WSDL

Choose **Import WSDL → URL**. Enter your service address or try this local example.

```text
http://localhost:3000/CustomerService.svc?wsdl
```

Click **Import** and select an operation in **Collections**. Courier fills in the endpoint, SOAP version, action, and request envelope. Review the generated values before sending, especially for operations that change data.

- **Working with files?** Select the WSDL and its XSDs together under **Files**, or use **Paste XML** for a self-contained document. Neither option fetches linked schemas.
- **Missing a schema?** Courier appends `?wsdl` to a bare `.svc` URL. Try `?singleWsdl` if your WCF service publishes its schemas on another host.
- **Already have an envelope?** Click **+**, choose the SOAP version, and enter the action URI without quotes. Courier sets `SOAPAction` for SOAP 1.1 and the `action` parameter of `Content-Type` for SOAP 1.2.

## Working with requests

Click **Format** to indent XML. Fold nested elements in the gutter or turn on line wrapping in the toolbar. Drag the divider to give a large response more space. Each response includes the HTTP status, elapsed time, and body size. You can copy or download the current view.

**Save** keeps a request in a collection for later use. **History** keeps up to 50 recent exchanges until you reload the page.

<details>
<summary><strong>Keyboard shortcuts</strong></summary>

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Send | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | <kbd>⌘</kbd> + <kbd>Enter</kbd> |
| Save to a collection | <kbd>Ctrl</kbd> + <kbd>S</kbd> | <kbd>⌘</kbd> + <kbd>S</kbd> |
| Format XML | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> | <kbd>⌥</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> |
| New request | <kbd>Alt</kbd> + <kbd>N</kbd> | <kbd>⌥</kbd> + <kbd>N</kbd> |
| Search requests | <kbd>/</kbd> | <kbd>/</kbd> |
| Find in editor | <kbd>Ctrl</kbd> + <kbd>F</kbd> | <kbd>⌘</kbd> + <kbd>F</kbd> |

</details>

### Credentials and storage

Set HTTP Basic or Bearer credentials under **Auth** and custom HTTP headers under **Headers**. Send credentials over HTTPS. Courier listens on IPv4 loopback by default. Keep the server private because it can reach services available to your computer.

> [!IMPORTANT]
> Collections live in your browser's local storage. Courier excludes **Auth** values and common credential headers from saved requests and history. Secrets in URLs, XML bodies, and other custom headers can still be saved.

## Compatibility

Courier supports **SOAP 1.1 and 1.2 over HTTP and HTTPS**. It has been tested with WCF `BasicHttpBinding` and a text-encoded SOAP 1.2 `CustomBinding` on Mono 6.12.

| Area | Behavior |
| --- | --- |
| WSDL 1.1 | Uses the first HTTP(S) SOAP port and generates examples for common document/literal contracts. Repeated elements get one example. Choices use the first branch. |
| Metadata | URL imports use unauthenticated GET requests and follow same-origin schema links, up to 32 documents and 16 MiB total. |
| Transport | One request at a time. The timeout defaults to 30 seconds and can be set to 1–120 seconds in **Settings**. Redirects are displayed without following them. |
| Responses | Up to 8 MiB of UTF-8 text, including HTTP error bodies. |

You can edit SOAP headers directly in the envelope. Courier doesn't generate WS-Addressing or WS-Security headers. Windows integrated authentication, MTOM, binary encoding, and `net.tcp` are unsupported.

## Contributing

Found a contract that imports incorrectly? [Open an issue](https://github.com/Hubert-Rybak/wcf-courier/issues/new) with a minimal, anonymized WSDL or XML example and the result you expected.

The [contribution guide](CONTRIBUTING.md) explains how the [Blood](https://blood-lang.org/) server and [CodeMirror](https://codemirror.net/) editor work together. Start with [building from source](CONTRIBUTING.md#build-from-source) or [running the tests](CONTRIBUTING.md#run-the-tests).
