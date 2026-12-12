#!/bin/sh
# Builds mac/build/webviz.app: the webviz page in its own window, fed by the Mac's system audio.
# Needs only Apple's Command Line Tools (xcode-select --install), not Xcode.
set -e
cd "$(dirname "$0")"
app=build/webviz.app
rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/web"

# Some Command Line Tools installs keep a stale module.modulemap next to bridging.modulemap,
# which breaks every Swift build ("redefinition of module 'SwiftBridging'"). Hide it for this build.
flags=""
swift_inc=/Library/Developer/CommandLineTools/usr/include/swift
if [ -f "$swift_inc/module.modulemap" ] && [ -f "$swift_inc/bridging.modulemap" ]; then
  tmp=$(mktemp -d)
  : > "$tmp/empty.modulemap"
  printf '{"version":0,"roots":[{"name":"%s/module.modulemap","type":"file","external-contents":"%s/empty.modulemap"}]}\n' "$swift_inc" "$tmp" > "$tmp/vfs.yaml"
  flags="-vfsoverlay $tmp/vfs.yaml"
fi

swiftc -O -swift-version 5 -target "$(uname -m)-apple-macosx14.2" $flags Sources/*.swift -o "$app/Contents/MacOS/webviz"

cp Info.plist "$app/Contents/Info.plist"
cp ../index.html ../style.css "$app/Contents/Resources/web/"
cp -R ../src "$app/Contents/Resources/web/src"
if [ -f AppIcon.icns ]; then cp AppIcon.icns "$app/Contents/Resources/"; fi

# Ad-hoc signature: enough for macOS to run the app and remember its audio permission.
# The permission is tied to this exact build, so a rebuild asks for it again.
codesign --force --sign - "$app"
echo "built $app"
