# Courier

A local test client for WCF services. Give it a WSDL, pick an operation and send a SOAP request. It runs in your browser and needs no account. Built with [Blood](https://blood-lang.org).

[![Watch the 24-second Courier demo showing a WSDL import, a customer lookup and a SOAP fault](docs/film.jpg)](docs/film.mp4)

[Watch the 24-second demo](docs/film.mp4) · [Download the MP4](https://github.com/Hubert-Rybak/wcf-courier/raw/refs/heads/master/docs/film.mp4)

## Download

Choose your platform and extract the entire ZIP. Each [release](https://github.com/Hubert-Rybak/wcf-courier/releases/latest) includes the native server, the browser workspace and a launcher. You don't need Blood or Node.js to run it.

| Download | System | Start Courier |
| --- | --- | --- |
| [Windows ZIP](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-windows-x64.zip) | Windows 10 or 11, x64 | Double-click `Start Courier.cmd` |
| [Linux ZIP](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-linux-x64.zip) | Linux x64 with glibc 2.34+ | Run `./start.sh` in the extracted folder |
| [macOS ZIP](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/Courier-macos-universal.zip) | macOS 15+, Apple silicon or Intel | Double-click `Start Courier.command` |

Keep the terminal open while using Courier. Press Ctrl+C there to stop it. To contact external services, you need curl on your PATH. We recommend curl 8.4 or newer.

If Windows reports a missing `VCRUNTIME140.dll`, install the [Microsoft Visual C++ x64 Redistributable](https://aka.ms/vs/17/release/vc_redist.x64.exe).

Windows may warn about the unsigned executable. The macOS executable is ad hoc signed and has no Apple notarization. You can compare the ZIP's SHA-256 hash with [SHA256SUMS.txt](https://github.com/Hubert-Rybak/wcf-courier/releases/latest/download/SHA256SUMS.txt).

## Try a request

Open [localhost:3000](http://localhost:3000). On first launch, **GetCustomer** shows a reply from one of three built-in services. Change `1042` to `1043` and click **Send** to look up Jordan Lee. Try `0` to see a SOAP fault. All nine sample operations work offline.

![Courier showing the GetCustomer request for customer 1042 and the formatted reply for Alex Morgan](docs/Courier-desktop.png)

[See the mobile layout](docs/Courier-mobile.png)

## What it does

1. Reads a WSDL and turns its operations into a collection of editable SOAP requests.
2. Sends SOAP 1.1 and 1.2 over HTTP or HTTPS, with custom headers and optional Basic or Bearer authentication.
3. Shows the status, elapsed time and size of each reply. Switch between formatted XML, raw text and HTTP headers, even when the server returns a fault.
4. Lets you fold XML, wrap long lines and drag the divider between request and response. Copy or download the view you're reading.
5. Saves requests in your browser. Open **History** to revisit an earlier request and its reply.

| Keys | Action |
| --- | --- |
| Ctrl + Enter | Send a request |
| Ctrl + S | Save to a collection |
| Alt + Shift + F | Format the XML |
| Alt + N | Start a new request |
| / | Search requests |
| Ctrl + F in an editor | Find text |

On a Mac, use Command for Ctrl and Option for Alt.

## Import a WSDL

1. Click **Import WSDL**. Enter a service URL ending in `.svc`, `?wsdl` or `?singleWsdl`. To follow the demo, use `http://localhost:3000/CustomerService.svc?wsdl`.
2. Click **Import** and choose an operation from the new collection. Courier fills in the endpoint, action and XML envelope.
3. Check the sample values. Add any HTTP headers or credentials the service needs, then click **Send**. A request to a real service can change its data.

For local files, choose **Files** and select the WSDL and its XSDs together. For a self-contained document, choose **Paste XML**. Only URL imports fetch linked files, and only from the same origin. If your service hosts schemas elsewhere, try `?singleWsdl`.

You can also click **+** and write an envelope yourself. Enter the action without quotes. Courier puts it in the `SOAPAction` header for SOAP 1.1 and in `Content-Type` for SOAP 1.2.

## Good to know

- **Privacy.** Collections live in browser storage. URLs, XML and custom headers can contain secrets. The Auth fields stay in the open request tab. Courier excludes common credential headers from saved requests and history. Reloading clears history.
- **Network.** Courier listens on IPv4 loopback by default. Keep it private because it can reach services available to the computer running it. Use HTTPS for credentials. To change the port, run `COURIER_PORT=3100 ./courier`.
- **Contracts.** Courier uses the first HTTP(S) SOAP port in a WSDL 1.1 document. It handles common document/literal contracts. For repeated fields it generates one example, and for a choice it takes the first branch. Metadata downloads use an unauthenticated GET.
- **Limits.** Linked metadata is limited to 32 documents and 16 MiB in total. Replies can contain up to 8 MiB of UTF-8 text. Requests run one at a time. The default timeout is 30 seconds. Courier shows redirects without following them.
- **Bindings.** You can edit SOAP headers in the envelope. Courier has no automatic WS-Addressing or WS-Security, Windows integrated authentication, MTOM, binary encoding or `net.tcp` support.

## How it works

[Blood](https://blood-lang.org) handles [service discovery](wsdl.blood), [XML formatting](format.blood), the [local server](main.blood) and the [sample services](demo.blood). The [HTTP client](transport.blood) passes the URL, headers and body to the system's curl through a pipe. This keeps them out of the command line and uses the system's TLS certificate checks.

The browser interface uses JavaScript and [CodeMirror](https://codemirror.net/). The fonts and editor ship in the local bundle. Node.js is used to build the bundle and run tests.

## Build from source

[Download the source](https://github.com/Hubert-Rybak/wcf-courier/archive/refs/heads/master.zip) or clone the repository. On Linux, install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang 16 or newer, Node.js 22 or newer, npm and curl. We recommend curl 8.4 or newer.

Run these commands in the project directory.

```sh
npm ci
npm run build
blood pkg fetch
blood build
./courier
```

## Development and tests

After the first build, use `blood run` during development. Run `npm run build` again after changing the JavaScript or CSS.

```sh
blood check
blood lint
blood test --engine native
blood build
npm test
```

The [browser test](tests/browser.mjs) starts Courier on port 3987 and a separate SOAP server. Set `CHROMIUM` if Chromium is outside `/usr/bin/chromium`, or `COURIER_BIN` to test another build.

We tested on Linux with Blood 0.0.26, Clang 19, curl 8.14 and Chromium. We also sent requests to Mono 6.12 WCF services using `BasicHttpBinding` and a SOAP 1.2 text `CustomBinding`. Those checks covered linked schemas, nested records, Unicode and HTTP 500 faults.

## Release builds

Publishing a GitHub Release runs [Release downloads](.github/workflows/release.yml) for its tag. Every job runs the Blood tests and checks the extracted ZIP. Windows and Linux runners [launch the packaged app](tests/release.mjs) and send a SOAP request to a local server.

The [macOS build](tools/build-macos.sh) cross-compiles on Ubuntu using Clang, LLVM and Zig's libSystem interface. It checks both architectures, their deployment targets and the presence of ad hoc signatures. These checks do not run the app on a Mac. Once all three builds pass, the workflow attaches the ZIPs and their checksums to the release.

To test a branch before tagging, choose **Actions → Release downloads → Run workflow**. Manual runs leave the packages in GitHub Actions and don't change any releases.
