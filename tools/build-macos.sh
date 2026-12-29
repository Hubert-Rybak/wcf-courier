#!/usr/bin/env bash
# Cross-build both slices on Ubuntu. No Apple runtime files are bundled.
set -euo pipefail
mkdir -p "$RUNNER_TEMP/darwin"
stub="$RUNNER_TEMP/darwin/libSystem.tbd"
curl --retry 4 -fsSLo "$stub" https://raw.githubusercontent.com/ziglang/zig/0.14.1/lib/libc/darwin/libSystem.tbd
echo "cdb2217019505764ef1c0ede11f4702e5cbc8900aae7759bd08aed08ba5e6b33  $stub" | sha256sum --check
export BLOOD_CC="$PWD/tools/darwin-clang"
unset BLOOD_CPU
blood --frozen build --target macos-arm64 -o "$RUNNER_TEMP/courier-arm64"
BLOOD_CPU=x86-64 blood --frozen build --target macos-x64 -o "$RUNNER_TEMP/courier-x64"
llvm-lipo-18 -create "$RUNNER_TEMP/courier-arm64" "$RUNNER_TEMP/courier-x64" -output courier
