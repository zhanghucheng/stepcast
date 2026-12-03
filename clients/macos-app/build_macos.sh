#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
APP_NAME="StepCast"
BUILD_DIR="$ROOT_DIR/release_artifacts"
APP_BUNDLE="$BUILD_DIR/${APP_NAME}.app"
DMG_OUT="$BUILD_DIR/StepCast-macOS-v0.1.0.dmg"
EXT_ZIP="$BUILD_DIR/StepCast-Browser-Extension-v0.1.0.zip"

rm -rf "$BUILD_DIR"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"

cat > "$APP_BUNDLE/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key>
  <string>StepCast</string>
  <key>CFBundleIdentifier</key>
  <string>app.meloza.stepcast</string>
  <key>CFBundleName</key>
  <string>StepCast</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>0.1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

cp "$ROOT_DIR/clients/browser-extension/studio.html" "$APP_BUNDLE/Contents/Resources/studio.html"
cp "$ROOT_DIR/clients/browser-extension/studio.js" "$APP_BUNDLE/Contents/Resources/studio.js"

swiftc -O \
  -framework Cocoa \
  -framework WebKit \
  "$ROOT_DIR/clients/macos-app/StepCast.swift" \
  -o "$APP_BUNDLE/Contents/MacOS/StepCast"

codesign --force --deep --sign - "$APP_BUNDLE"

DMG_STAGE="$BUILD_DIR/dmg_stage"
mkdir -p "$DMG_STAGE"
cp -R "$APP_BUNDLE" "$DMG_STAGE/"
ln -s /Applications "$DMG_STAGE/Applications"
hdiutil create -volname "StepCast v0.1.0" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG_OUT" >/dev/null
rm -rf "$DMG_STAGE"

(cd "$ROOT_DIR/clients/browser-extension" && zip -qr "$EXT_ZIP" . -x "*.DS_Store")

ls -lh "$DMG_OUT" "$EXT_ZIP"
