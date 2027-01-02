#!/bin/sh
# Builds "Grand Prix.app": app/mac.sh <folder with node-arm64 and/or node-x86_64> <output folder>. Needs a Mac with Apple's command line tools, and `npm run build` first.
set -eu
R=$(cd "$(dirname "$0")/.." && pwd); RT=$1; A="$2/Grand Prix.app"; V=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' "$R/package.json" | head -1)
rm -rf "$A"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources/game/src"; G="$A/Contents/Resources/game"
cp "$R/app/icon.icns" "$A/Contents/Resources/"; cp -R "$R/dist" "$R/server" "$G/"; cp -R "$R/src/sim" "$R/src/net" "$R/src/data" "$R/src/paint.js" "$G/src/"; cp -R "$RT" "$G/runtime"; echo '{ "name": "grand-prix", "private": true, "type": "module" }' > "$G/package.json"
cat > "$A/Contents/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Grand Prix</string><key>CFBundleDisplayName</key><string>Grand Prix</string><key>CFBundleExecutable</key><string>Grand Prix</string><key>CFBundleIdentifier</key><string>io.github.mrgehlot.grand-prix</string>
<key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>$V</string><key>CFBundleVersion</key><string>$V</string><key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.racing-games</string><key>NSHighResolutionCapable</key><true/><key>NSSupportsAutomaticGraphicsSwitching</key><false/>
<key>NSLocalNetworkUsageDescription</key><string>Grand Prix finds your friends' races on this Wi-Fi and lets them join yours.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
<key>NSHumanReadableCopyright</key><string>Unofficial fan project, not connected to Formula 1 or the teams.</string>
</dict></plist>
P
T=$(mktemp -d); for a in arm64 x86_64; do [ -f "$RT/node-$a" ] && swiftc -O -target $a-apple-macos13.0 "$R/app/mac.swift" -o "$T/$a"; done; lipo -create "$T"/* -output "$A/Contents/MacOS/Grand Prix"
codesign --force --sign - "$A"; codesign --verify --strict "$A"; echo "$A"
