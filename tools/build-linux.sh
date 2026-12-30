#!/usr/bin/env bash
# Build the native X11/Wayland UI with a relocatable wgpu runtime.
set -euo pipefail
cd "$(dirname "$0")/.."
version=v29.0.1.1
archive=dist/wgpu-linux-x86_64-release.zip
sha256=95a4d90c071005a98d03eab348beaa6b07e16eb00d1dcdb9f8348f75eb97ec5a
mkdir -p dist/wgpu/bin
if [[ ! -f $archive ]]; then
    curl -fsSL --retry 4 -o "$archive.tmp" \
        "https://github.com/gfx-rs/wgpu-native/releases/download/$version/${archive##*/}"
    mv "$archive.tmp" "$archive"
fi
echo "$sha256  $archive" | sha256sum --check
unzip -qo "$archive" 'include/*' lib/libwgpu_native.so -d dist/wgpu
cp dist/wgpu/lib/libwgpu_native.so .
# Blood accepts external FFI headers in the compiler prefix beside bin/.
install -m 755 tools/linux-clang dist/wgpu/bin/linux-clang
export BLOOD_CC="$PWD/dist/wgpu/bin/linux-clang" BLOOD_CPU=x86-64
blood --frozen build -o courier
# Fail the build rather than ship a headless binary or a build-machine library path.
readelf -d courier | grep -F 'libwgpu_native.so'
readelf -d courier | grep -F '$ORIGIN'
if [[ ${1:-} == --test ]]; then
    install -m 755 tools/linux-clang dist/wgpu/bin/test-clang
    BLOOD_CC="$PWD/dist/wgpu/bin/test-clang" blood --frozen test --engine native
fi
