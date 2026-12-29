# Contributing to Courier

A small, reproducible WCF example is often the most helpful contribution. You can [report a problem](https://github.com/Hubert-Rybak/wcf-courier/issues/new) without building Courier.

## Report a problem

Include the Courier version, operating system, browser, and the steps that reproduce the problem. Describe what you expected and what happened instead.

- For an **import issue**, include a minimal WSDL and any required XSDs. Mention whether you used **URL**, **Files**, or **Paste XML**.
- For a **SOAP issue**, include the binding, SOAP version, action, HTTP status, and a short request or fault that illustrates the problem.
- For an **editor issue**, try to reproduce it with [the offline sample](README.md#try-a-request-offline).

Use fictional data. Remove credentials, cookies, internal URLs, and customer information from files, traces, and screenshots before posting.

## Build from source

On Linux, install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang 16 or newer, Node.js 22 or newer, npm, and curl (8.4 or newer recommended).

```sh
git clone https://github.com/Hubert-Rybak/wcf-courier.git
cd wcf-courier
npm ci
npm run build
blood pkg fetch
blood build
./courier
```

Open [localhost:3000](http://localhost:3000). After the first build, use `blood run` to try server changes. Rebuild the browser bundle with `npm run build` after editing JavaScript or CSS.

## Where to make a change

| Source | Responsibility |
| --- | --- |
| [main.blood](main.blood) | Serves the browser files and routes imports, formatting, and SOAP calls. |
| [wsdl.blood](wsdl.blood) | Resolves WSDL operations and schema types into editable request templates. |
| [transport.blood](transport.blood) | Builds SOAP headers and sends the URL, headers, and body to curl over standard input. This keeps them off the command line and preserves curl's TLS verification. |
| [format.blood](format.blood) | Formats XML for the request editor and response viewer. |
| [demo.blood](demo.blood) | Supplies sample contracts, responses, and faults. |
| [web/app.js](web/app.js) and [web/editor.js](web/editor.js) | Manages collections, tabs, and history, and integrates CodeMirror. |

## Run the tests

Install Chromium for the browser test. Run these checks from the project root after building the browser bundle.

```sh
blood check
blood lint
blood test --engine native
blood build
npm test
```

The [browser test](tests/browser.mjs) starts Courier on port `3987` and a separate SOAP service on a free port. Set `CHROMIUM` if your browser executable is outside `/usr/bin/chromium` or `COURIER_BIN` to test another server build.

For a bug fix, add a focused regression case to the relevant [WSDL](wsdl_tests.blood), [formatting](format_tests.blood), [demo](demo_tests.blood), or [transport](transport.blood) tests. Use the browser test for interactions that span the editor and server. In your pull request, explain the user-visible change and the checks you ran. Include a screenshot for layout changes.

## Release builds

Publishing a GitHub Release starts [Release downloads](.github/workflows/release.yml) from the release tag. Each job builds the browser bundle, runs the native Blood tests, and checks the extracted [ZIP package](tools/package.py).

- **Windows and Linux** runners [launch the packaged server](tests/release.mjs), load the workspace, and send a SOAP request to an independent local service.
- **macOS** uses a [cross-build on Ubuntu](tools/build-macos.sh) with Clang, LLVM, and Zig's libSystem interface. The workflow checks both architectures, their deployment targets, and the presence of ad hoc signatures. A native macOS launch still needs a Mac.

When all three jobs pass, the workflow attaches the ZIPs and `SHA256SUMS.txt` to the release. Maintainers can test a branch under **Actions → Release downloads → Run workflow**. Manual runs keep their artifacts in Actions and leave published releases unchanged.
