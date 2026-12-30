#!/usr/bin/env bash
# Run after tools/build-macos.sh. The argument points to the extracted Blood SDK.
set -euo pipefail
sdk=${1:?Pass the Blood SDK directory}
sdk=$(cd "$sdk" && pwd)
cd "$(dirname "$0")/.."

version=${RELEASE_TAG:-}
if [[ -z $version && ${GITHUB_REF_TYPE:-} == tag ]]; then
    version=$GITHUB_REF_NAME
fi
if [[ -z $version ]]; then
    version=$(awk -F '"' '/^[[:space:]]*version:/ {print $2; exit}' package.blood)
fi
if [[ ! $version =~ ^v?([0-9]+\.[0-9]+\.[0-9]+)([-+][a-zA-Z0-9.+-]+)?$ ]]; then
    echo "Expected a release version such as v1.1.0, got $version" >&2
    exit 1
fi
version=${BASH_REMATCH[1]}

work=$(mktemp -d "${TMPDIR:-/tmp}/courier-package.XXXXXXXX")
trap 'rm -r "$work"' EXIT
app="$work/Courier.app"
resources="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$resources/licenses" dist
install -m 755 courier "$app/Contents/MacOS/Courier"
cp "$sdk/LICENSE" "$sdk/THIRD-PARTY-NOTICES.md" "$sdk/UNICODE-LICENSE.txt" "$resources/licenses/"
cp tools/licenses/*.txt "$resources/licenses/"

icon_key=
if [[ -f tools/Courier.png ]]; then
    icons="$work/Courier.iconset"
    mkdir "$icons"
    for size in 16 32 128 256 512; do
        sips -z "$size" "$size" tools/Courier.png --out "$icons/icon_${size}x$size.png" >/dev/null
        sips -z "$((size * 2))" "$((size * 2))" tools/Courier.png --out "$icons/icon_${size}x$size@2x.png" >/dev/null
    done
    iconutil -c icns "$icons" -o "$resources/Courier.icns"
    icon_key='<key>CFBundleIconFile</key><string>Courier.icns</string>'
fi

cat > "$app/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleIdentifier</key><string>com.github.hubert-rybak.wcf-courier</string>
    <key>CFBundleName</key><string>Courier</string>
    <key>CFBundleExecutable</key><string>Courier</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleShortVersionString</key><string>$version</string>
    <key>CFBundleVersion</key><string>$version</string>
    <key>LSMinimumSystemVersion</key><string>15.0</string>
    <key>LSApplicationCategoryType</key><string>public.app-category.developer-tools</string>
    <key>NSHighResolutionCapable</key><true/>
    $icon_key
</dict>
</plist>
EOF
plutil -lint "$app/Contents/Info.plist"
codesign --force --sign - --timestamp=none "$app"
archive=dist/Courier-macos-universal.zip
ditto -c -k --keepParent "$app" "$archive"

# Check the exact bundle that a user will extract.
ditto -x -k "$archive" "$work/unpacked"
app="$work/unpacked/Courier.app"
codesign --verify --strict --all-architectures "$app"
xcrun lipo "$app/Contents/MacOS/Courier" -verify_arch arm64 x86_64
"$app/Contents/MacOS/Courier" --desktop samples | grep -F 'GetCustomer' >/dev/null
