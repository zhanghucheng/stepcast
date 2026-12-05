#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
APP_NAME="StepCast"
VERSION="0.3.0"
BUILD_DIR="$ROOT_DIR/release_artifacts"
APP_BUNDLE="$BUILD_DIR/${APP_NAME}.app"
DMG_OUT="$BUILD_DIR/StepCast-macOS-v${VERSION}.dmg"
EXT_ZIP="$BUILD_DIR/StepCast-Browser-Extension-v${VERSION}.zip"
FF_ZIP="$BUILD_DIR/StepCast-Firefox-Extension-v${VERSION}.zip"
TMP_BUILD="$BUILD_DIR/_tmp"

rm -rf "$BUILD_DIR"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources" "$TMP_BUILD"

# 1. Generate high-resolution Braun optical viewfinder AppIcon.icns using native Swift CoreGraphics
cat > "$TMP_BUILD/make_icon.swift" << 'SWIFT'
import Cocoa

let size = 1024
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: size,
    pixelsHigh: size,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
)!
rep.size = NSSize(width: size, height: size)

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let ctx = NSGraphicsContext.current!.cgContext

// Rounded chassis (Braun warm gray #EAE9E3 with charcoal frame)
let bgRect = CGRect(x: 64, y: 64, width: 896, height: 896)
let bgPath = CGPath(roundedRect: bgRect, cornerWidth: 196, cornerHeight: 196, transform: nil)
ctx.setFillColor(CGColor(red: 0.918, green: 0.914, blue: 0.890, alpha: 1.0))
ctx.addPath(bgPath)
ctx.fillPath()

ctx.setStrokeColor(CGColor(red: 0.078, green: 0.078, blue: 0.075, alpha: 1.0))
ctx.setLineWidth(28)
ctx.addPath(bgPath)
ctx.strokePath()

// Dark optical aperture barrel
let outerLens = CGRect(x: 202, y: 202, width: 620, height: 620)
ctx.setFillColor(CGColor(red: 0.078, green: 0.078, blue: 0.075, alpha: 1.0))
ctx.fillEllipse(in: outerLens)

// Subtle inner optical ring
let midLens = CGRect(x: 274, y: 274, width: 476, height: 476)
ctx.setStrokeColor(CGColor(red: 0.34, green: 0.335, blue: 0.315, alpha: 1.0))
ctx.setLineWidth(14)
ctx.strokeEllipse(in: midLens)

// Braun International Orange focus ring (#DF4618)
let orangeRing = CGRect(x: 348, y: 348, width: 328, height: 328)
ctx.setStrokeColor(CGColor(red: 0.875, green: 0.275, blue: 0.094, alpha: 1.0))
ctx.setLineWidth(38)
ctx.strokeEllipse(in: orangeRing)

// Center optical glint dot
let centerDot = CGRect(x: 452, y: 452, width: 120, height: 120)
ctx.setFillColor(CGColor(red: 0.875, green: 0.275, blue: 0.094, alpha: 1.0))
ctx.fillEllipse(in: centerDot)

// Corner indicator pill (top-right orange accent)
let led = CGRect(x: 744, y: 744, width: 72, height: 72)
ctx.setFillColor(CGColor(red: 0.875, green: 0.275, blue: 0.094, alpha: 1.0))
ctx.fillEllipse(in: led)

NSGraphicsContext.restoreGraphicsState()

let pngData = rep.representation(using: .png, properties: [:])!
try! pngData.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
SWIFT

swift "$TMP_BUILD/make_icon.swift" "$TMP_BUILD/icon_1024.png"

ICONSET="$TMP_BUILD/AppIcon.iconset"
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s "$TMP_BUILD/icon_1024.png" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  s2=$((s * 2))
  sips -z $s2 $s2 "$TMP_BUILD/icon_1024.png" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP_BUNDLE/Contents/Resources/AppIcon.icns"

# 2. Write complete Info.plist (with ATS local networking + screen capture permission copy)
cat > "$APP_BUNDLE/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key>
  <string>StepCast</string>
  <key>CFBundleExecutable</key>
  <string>StepCast</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>app.meloza.stepcast</string>
  <key>CFBundleName</key>
  <string>StepCast</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>0.3.0</string>
  <key>CFBundleVersion</key>
  <string>3</string>
  <key>LSApplicationCategoryType</key>
  <string>public.app-category.productivity</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSScreenCaptureUsageDescription</key>
  <string>StepCast captures screenshots locally on your Mac to build interactive SOP and bug-repro guides with automatic click zoom. Zero bytes are uploaded to the cloud.</string>
  <key>NSAppTransportSecurity</key>
  <dict>
    <key>NSAllowsLocalNetworking</key>
    <true/>
  </dict>
</dict>
</plist>
EOF

# 3. Bundle latest Studio HTML/JS
cp "$ROOT_DIR/clients/browser-extension/studio.html" "$APP_BUNDLE/Contents/Resources/studio.html"
cp "$ROOT_DIR/clients/browser-extension/studio.js" "$APP_BUNDLE/Contents/Resources/studio.js"

# 4. Compile Universal Binary (arm64 + x86_64) targeting macOS 13.0+
echo "Compiling arm64 slice..."
swiftc -O -swift-version 5 \
  -target arm64-apple-macosx13.0 \
  -framework Cocoa \
  -framework WebKit \
  -framework CoreGraphics \
  -framework ApplicationServices \
  "$ROOT_DIR/clients/macos-app/StepCast.swift" \
  -o "$TMP_BUILD/StepCast-arm64"

if swiftc -O -swift-version 5 \
  -target x86_64-apple-macosx13.0 \
  -framework Cocoa \
  -framework WebKit \
  -framework CoreGraphics \
  -framework ApplicationServices \
  "$ROOT_DIR/clients/macos-app/StepCast.swift" \
  -o "$TMP_BUILD/StepCast-x86_64" 2>/dev/null; then
  echo "Creating Universal Binary (arm64 + x86_64)..."
  lipo -create "$TMP_BUILD/StepCast-arm64" "$TMP_BUILD/StepCast-x86_64" -output "$APP_BUNDLE/Contents/MacOS/StepCast"
else
  echo "x86_64 cross-compile unavailable; using arm64 slice."
  cp "$TMP_BUILD/StepCast-arm64" "$APP_BUNDLE/Contents/MacOS/StepCast"
fi
chmod +x "$APP_BUNDLE/Contents/MacOS/StepCast"

# 5. Ad-hoc sign bundle cleanly
codesign --force --deep --sign - "$APP_BUNDLE"
codesign --verify --deep --strict "$APP_BUNDLE"

# 6. Create DMG with Applications symlink and First-Run guide
DMG_STAGE="$BUILD_DIR/dmg_stage"
mkdir -p "$DMG_STAGE"
cp -R "$APP_BUNDLE" "$DMG_STAGE/"
ln -s /Applications "$DMG_STAGE/Applications"
cat > "$DMG_STAGE/First-Run-macOS-Tip.txt" << 'TXT'
StepCast Desktop Studio for macOS (v0.2.0 Universal)
====================================================
1. Drag StepCast.app into your Applications folder.
2. Because this open-source build is not yet Apple-notarized:
   On first launch, click "Done" on the macOS Gatekeeper dialog, then open:
   System Settings -> Privacy & Security -> scroll to Security -> click "Open Anyway" next to StepCast.
   (Alternatively, build locally from source via clients/macos-app/build_macos.sh or use Web Studio at https://stepcast.meloza.app/web-studio.html)
3. To capture your screen, grant Screen Recording permission in:
   System Settings -> Privacy & Security -> Screen Recording -> StepCast
   (Optional: enable Accessibility for automatic capture on every mouse click.)
TXT

hdiutil create -volname "StepCast v${VERSION}" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG_OUT" >/dev/null
rm -rf "$DMG_STAGE" "$TMP_BUILD"

# 6b. Generate Homebrew Cask formula with exact SHA-256
DMG_SHA256="$(shasum -a 256 "$DMG_OUT" | awk '{print $1}')"
mkdir -p "$ROOT_DIR/Casks"
cat > "$ROOT_DIR/Casks/stepcast.rb" << CASK
cask "stepcast" do
  version "${VERSION}"
  sha256 "${DMG_SHA256}"

  url "https://github.com/zhanghucheng/stepcast/releases/download/v#{version}/StepCast-macOS-v#{version}.dmg"
  name "StepCast"
  desc "1-click auto-zoom interactive SOP & bug-repro recorder (100% local-first)"
  homepage "https://stepcast.meloza.app/"

  depends_on macos: ">= :ventura"

  app "StepCast.app"

  zap trash: [
    "~/Library/Application Support/StepCast",
    "~/Library/Preferences/app.meloza.stepcast.plist",
  ]
end
CASK

# 7. Rebuild Chrome/Edge extension zip and Firefox AMO-compatible extension zip
(cd "$ROOT_DIR/clients/browser-extension" && zip -qr "$EXT_ZIP" . -x "*.DS_Store")

FF_STAGE="$BUILD_DIR/_firefox_stage"
rm -rf "$FF_STAGE"
cp -R "$ROOT_DIR/clients/browser-extension" "$FF_STAGE"
python3 -c '
import json, sys
p = sys.argv[1]
m = json.load(open(p, "r", encoding="utf-8"))
m["background"] = {"scripts": ["background.js"]}
m["browser_specific_settings"] = {
    "gecko": {
        "id": "stepcast@meloza.app",
        "strict_min_version": "109.0"
    }
}
json.dump(m, open(p, "w", encoding="utf-8"), indent=2)
' "$FF_STAGE/manifest.json"
(cd "$FF_STAGE" && zip -qr "$FF_ZIP" . -x "*.DS_Store")
rm -rf "$FF_STAGE"

file "$APP_BUNDLE/Contents/MacOS/StepCast"
ls -lh "$DMG_OUT" "$EXT_ZIP" "$FF_ZIP"
