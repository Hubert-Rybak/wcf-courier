#!/usr/bin/env bash
# Blood ships a macOS compiler only for Apple silicon. Emit both targets with
# the Linux SDK, then let Xcode on either Mac architecture build the UI hosts.
set -euo pipefail
if [[ $# != 2 || ( $1 != emit && $1 != link ) ]]; then
    echo "Usage: tools/macos-ir.sh emit|link <directory>" >&2
    exit 2
fi
if [[ $1 == emit ]]; then mkdir -p "$2"; fi
bundle=$(cd "$2" && pwd)
cd "$(dirname "$0")/.."

if [[ $1 == emit ]]; then
    work=$(mktemp -d "${TMPDIR:-/tmp}/courier-ir.XXXXXXXX")
    trap 'rm -r "$work"' EXIT
    export MACOSX_DEPLOYMENT_TARGET=15.0
    export IR_CLANG=${IR_CLANG:-clang-19}
    unset BLOOD_CPU
    blood --frozen build --target macos-arm64 --emit ir -o "$work/arm64"
    BLOOD_CPU=x86-64 blood --frozen build --target macos-x64 --emit ir -o "$work/x64"
    for arch in arm64 x64; do
        (
            cd "$work/$arch"
            mkdir obj
            # Use Blood's target flags and compile the LLVM shards in parallel.
            flags=$(sed -n 's/^cflags: //p' MANIFEST.txt)
            export flags
            printf '%s\n' *.ll | xargs -P 4 -I {} sh -c \
                'exec "$IR_CLANG" -c $flags "$1" -o "obj/$1.o"' _ {}
            mkdir "$bundle/$arch"
            cp -R MANIFEST.txt obj native "$bundle/$arch/"
        )
    done
    exit 0
fi

# The generated bootstrap.sh omits the framework flags from pkg/ui. Compile
# its staged Objective-C and C files here against the Mac runner's own SDK.
for arch in arm64 x64; do
    (
        cd "$bundle/$arch"
        read -r -a flags <<< "$(sed -n 's/^native-cflags: //p' MANIFEST.txt)"
        xcrun clang "${flags[@]}" -Inative/p0000 -Inative/p0000/mac \
            native/p0000/linux/wayland_stubs.c native/p0000/mac/*.m obj/*.o \
            -framework AppKit -framework Metal -framework QuartzCore \
            -framework CoreText -framework CoreGraphics -framework ImageIO \
            -framework UniformTypeIdentifiers -framework Carbon -framework CoreVideo \
            -framework IOSurface -o courier
    )
done
xcrun lipo -create "$bundle/arm64/courier" "$bundle/x64/courier" -output courier
codesign --force --sign - --timestamp=none courier
xcrun lipo courier -verify_arch arm64 x86_64
./courier --desktop samples | grep -F 'GetCustomer' >/dev/null
