"""Bundle a built Courier checkout. Usage: python tools/package.py PLATFORM BLOOD_DIR"""

import argparse
import json
import os
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
LAUNCHERS = {
    "linux-x64": "start.sh",
    "macos-universal": "Start Courier.command",
    "windows-x64": "Start Courier.cmd",
}

UNIX_START = """#!/bin/sh
cd "$(dirname "$0")" || exit 1
echo "Open the address below in your browser. Press Ctrl+C here to stop Courier."
exec ./courier
"""
WINDOWS_START = r"""@echo off
pushd "%~dp0" || exit /b 1
echo Open the address below in your browser. Press Ctrl+C here to stop Courier.
.\courier.exe
if errorlevel 1 pause
popd
"""


def instructions(platform):
    launch = f'Double-click "{LAUNCHERS[platform]}".'
    if platform == "linux-x64":
        launch = "Open a terminal in this folder and run ./start.sh"
    return f"""Courier for WCF

1. Extract the entire ZIP. Keep the files together in the Courier folder.
2. {launch}
   Leave the terminal open.
3. Open http://localhost:3000 in your browser. If you set COURIER_PORT,
   use the address printed in the terminal instead.

Try GetCustomer with customerId 1043 and click Send. Try 0 for a SOAP fault.
The samples work offline. To call other services, make sure curl is on PATH.
See README.md for WSDL imports, authentication and keyboard shortcuts.

To stop Courier, press Ctrl+C in the terminal.
"""


def add(archive, name, data, executable=False):
    # SDK file times may predate the ZIP epoch. Give every entry a fixed
    # timestamp and explicit Unix permissions, even when building on Windows.
    info = ZipInfo(f"Courier/{name}")
    info.create_system = 3
    info.external_attr = (0o100755 if executable else 0o100644) << 16
    archive.writestr(info, data, compress_type=ZIP_DEFLATED)


def licenses(archive, sdk):
    for name in ("LICENSE", "THIRD-PARTY-NOTICES.md", "UNICODE-LICENSE.txt"):
        add(archive, f"licenses/blood/{name}", (sdk / name).read_bytes())

    packages = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))["packages"]
    for path in sorted(packages):
        # The bundler and browser test driver aren't part of the application.
        package = path.removeprefix("node_modules/")
        if package in ("", "esbuild", "playwright-core") or package.startswith("@esbuild/"):
            continue
        add(archive, f"licenses/npm/{package}/LICENSE", (ROOT / path / "LICENSE").read_bytes())


def package(platform, sdk):
    windows = platform == "windows-x64"
    binary = "courier.exe" if windows else "courier"
    output = ROOT / "dist" / f"Courier-{platform}.zip"
    output.parent.mkdir(exist_ok=True)
    with ZipFile(output, "w") as archive:
        add(archive, binary, (ROOT / binary).read_bytes(), executable=True)
        launcher = WINDOWS_START.replace("\n", "\r\n") if windows else UNIX_START
        add(archive, LAUNCHERS[platform], launcher, executable=True)
        add(archive, "GETTING-STARTED.txt", instructions(platform))
        # Screenshots, source and the demo film live on GitHub, outside the ZIP.
        guide = (ROOT / "README.md").read_text(encoding="utf-8")
        rev = os.environ.get("GITHUB_SHA", "master")
        repo = "Hubert-Rybak/wcf-courier"
        guide = re.sub(
            r"\]\((?!https?://|#)([^)]+)\)",
            lambda m: f"](https://github.com/{repo}/blob/{rev}/{m[1]})",
            guide,
        )
        guide = guide.replace(f"https://github.com/{repo}/blob/{rev}/docs/",
                              f"https://raw.githubusercontent.com/{repo}/{rev}/docs/")
        add(archive, "README.md", guide)
        for name in (
            "web/index.html", "web/logo.svg", "public/app.js",
            "public/app.js.LEGAL.txt", "public/app.css",
            "public/inter-latin-wght-normal.woff2",
            "public/jetbrains-mono-latin-wght-normal.woff2",
        ):
            add(archive, name, (ROOT / name).read_bytes())
        licenses(archive, sdk)
    print(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Package a Courier release")
    parser.add_argument("platform", choices=LAUNCHERS)
    parser.add_argument("blood_dir", type=Path, help="directory containing the Blood SDK license files")
    args = parser.parse_args()
    package(args.platform, args.blood_dir)
