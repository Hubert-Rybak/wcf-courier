#!/usr/bin/env bash
# Blood UI compiles its AppKit and Metal hosts against the selected macOS SDK.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $(uname -s) != Darwin ]]; then
    echo "Build on macOS with Xcode Command Line Tools 16.3 or newer." >&2
    exit 1
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/courier-build.XXXXXXXX")
trap 'rm -r "$work"' EXIT
export BLOOD_CC=/usr/bin/clang MACOSX_DEPLOYMENT_TARGET=15.0
unset BLOOD_CPU
blood --frozen build --target macos-arm64 -o "$work/arm64"
BLOOD_CPU=x86-64 blood --frozen build --target macos-x64 -o "$work/x86_64"
xcrun lipo -create "$work/arm64" "$work/x86_64" -output courier
codesign --force --sign - --timestamp=none courier
xcrun lipo courier -verify_arch arm64 x86_64
./courier --desktop samples | grep -F 'GetCustomer' >/dev/null
