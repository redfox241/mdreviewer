#!/usr/bin/env bash
# Build mdreviewer.app without the Wails CLI. Handy for local testing on macOS.
set -euo pipefail

cd "$(dirname "$0")/.."

echo "→ building frontend"
(cd frontend && npm run build)

echo "→ compiling Go binary"
mkdir -p build/bin
CGO_LDFLAGS="-framework UniformTypeIdentifiers" \
  go build -tags desktop,production -trimpath -o build/bin/mdreviewer .

APP="build/bin/mdreviewer.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

cp build/bin/mdreviewer "$APP/Contents/MacOS/mdreviewer"
ICONSET="build/bin/appicon.iconset"
rm -rf "$ICONSET"
mkdir -p "$ICONSET"
for spec in "16 icon_16x16.png" "32 icon_16x16@2x.png" "32 icon_32x32.png" "64 icon_32x32@2x.png" "128 icon_128x128.png" "256 icon_128x128@2x.png" "256 icon_256x256.png" "512 icon_256x256@2x.png" "512 icon_512x512.png" "1024 icon_512x512@2x.png"; do
  set -- $spec
  sips -z "$1" "$1" build/appicon.png --out "$ICONSET/$2" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/appicon.icns"
cp build/appicon.png "$APP/Contents/Resources/appicon.png"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key><string>mdreviewer</string>
  <key>CFBundleIdentifier</key><string>dev.mdreviewer.app</string>
  <key>CFBundleName</key><string>mdreviewer</string>
  <key>CFBundleDisplayName</key><string>mdreviewer</string>
  <key>CFBundleIconFile</key><string>appicon.icns</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.1.0</string>
  <key>CFBundleVersion</key><string>0.1.0</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
</dict>
</plist>
PLIST

codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true

echo "✓ $APP"
echo "  open $APP"
