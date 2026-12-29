# wcf-courier

Courier is a local WCF test client for SOAP 1.1 and SOAP 1.2 over HTTP and HTTPS. Blood handles service discovery, request templates, SOAP headers, XML formatting, the local HTTP server and the sample services. The browser workspace uses JavaScript and CodeMirror. The Blood client runs curl directly for outbound requests, with system TLS verification enabled.

[Build from source](#build-from-source) · [Try a request](#try-it) · [Mobile screenshot](docs/Courier-mobile.png)

![Courier showing an editable GetCustomer SOAP request and its formatted response](docs/Courier-desktop.png)

## Try it

1. **GetCustomer** opens with a response from the built-in service. Change the customer ID to `1043` and press **Send**. Use `0` to see a SOAP fault. The demo services are stateless and ignore authentication.
2. Select **Import WSDL** and enter a service URL ending in `.svc`, `?wsdl` or `?singleWsdl`. You can also paste XML or select a WSDL and its XSD files together. For an offline example, import `http://localhost:3000/CustomerService.svc?wsdl`.
3. Pick an operation in the new collection. Check the endpoint, action and sample values. Edit the envelope or use **+** for a blank request. Set HTTP headers and optional Basic or Bearer credentials. Sending a request to a real service can change its data.
4. Use **Format** to indent a request. Drag the divider to resize the editors. Compare **Pretty** and **Raw** or inspect HTTP headers. Copy and download act on the selected response view. The duration includes the browser round trip and curl startup. Size is the UTF-8 response body length.
5. **Save** stores the request in this browser. Use the menu on a collection or operation to manage it. History keeps the most recent exchanges in memory for the current page. Open Settings to set the theme, text size, indentation and timeout.

| Shortcut | Action |
| --- | --- |
| Ctrl/⌘ + Enter | Send |
| Ctrl/⌘ + S | Save |
| Alt + Shift + F | Format XML |
| Alt + N | New request |
| / | Filter requests |
| Ctrl/⌘ + F in an editor | Find text |

## Scope and privacy

- Use this as a single-user local tool. The process binds to IPv4 loopback by default. Keep it private since it can send requests to endpoints reachable from the host. The owner-only cloud preview sets `CODEX_PREVIEW_HOST` to allow a specific preview hostname and listen on all IPv4 interfaces. Run locally to reach services on your workstation.
- Collections persist in browser local storage, including URLs, XML and custom headers. Auth form values stay in the open request tab. Common credential headers such as Authorization, Cookie and X-API-Key are omitted from saved requests and history snapshots. Keep secrets out of saved URLs, bodies and custom headers. Responses may contain sensitive data. Use HTTPS for credentials.
- WSDL 1.1 import targets the first HTTP(S) SOAP port and common document/literal WCF contracts. Linked imports from the same origin are followed for URL imports only, up to 32 documents and 16 MiB. Prefer self-contained metadata for complex services. Metadata retrieval uses an unauthenticated GET. Templates use sample values, one instance of a repeating field and the first choice. Review generated XML against your contract.
- SOAP 1.1 sends a quoted SOAPAction. SOAP 1.2 carries the action in Content-Type. You can edit SOAP headers directly in the XML. There is no automatic WS-Addressing, WS-Security, Windows integrated authentication, binary encoding, MTOM or net.tcp support.
- Requests run one at a time with a configurable 1–120 second timeout. HTTP redirects are not followed. UTF-8 text responses are limited to 8 MiB. DTDs are rejected during formatting and WSDL import. Raw shows the decoded response text. If pretty-printing fails, the original text stays available.
- Blood is pre-alpha. The build was tested on Linux with Blood 0.0.26, Clang 19, curl 8.14 and Chromium. Live interoperability checks used Mono 6.12 WCF BasicHttpBinding and a text SOAP 1.2 CustomBinding, including imported schemas, nested data contracts, Unicode and HTTP 500 faults.

## Build from source

Install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26) and its platform prerequisites, including Clang 16+ on Linux. Install curl. Use the repository root as the working directory. Node.js 22+ and npm are needed to rebuild the browser bundle. Run the npm commands when building from a fresh clone. If you have a separate archive with compiled assets in `public/`, you can skip those commands.

```sh
npm ci
npm run build
blood pkg fetch
blood build
./courier
```

For development, `blood run` starts the app after the browser bundle is built. Rebuild the bundle after editing the JavaScript or CSS.

```sh
blood check
blood lint
blood test --engine native
npm test
```

The browser tests use the compiled executable, a temporary local SOAP server and Chromium. They need a free port 3987. Set `CHROMIUM` if Chromium is installed somewhere other than `/usr/bin/chromium`. Set `COURIER_BIN` to use another executable.

## Run the Linux build

After building or extracting the Linux package, open a terminal in the project directory and run `./courier`. Open [http://localhost:3000](http://localhost:3000) in a browser. Stop the process with Ctrl+C. To use another port, run `COURIER_PORT=3100 ./courier`.

The prebuilt Linux package targets Linux x86-64-v3 with glibc 2.34 or newer. Install a recent curl (8.4 or newer recommended) on PATH to contact external services. The browser assets, fonts and examples work offline. Run the program from the extracted directory so it can find the assets.
