#!/usr/bin/env bash
# Installs an empty app with the name of another one, so that Grabmux finds it on the emulator.
#   stand-in.sh com.whatsapp
set -euo pipefail
sdk=${ANDROID_HOME:?}
tools=$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
platform=$(find "$sdk/platforms" -name android.jar | sort -V | tail -1)
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
cat > "$folder/AndroidManifest.xml" <<XML
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="$1">
  <application android:hasCode="false" android:label="Stand-in" />
</manifest>
XML
"$tools/aapt2" link -o "$folder/app.apk" --manifest "$folder/AndroidManifest.xml" -I "$platform" \
  --min-sdk-version 29 --target-sdk-version 35 --version-code 1 --version-name 1
"$tools/zipalign" -f 4 "$folder/app.apk" "$folder/aligned.apk"
keytool -genkeypair -keystore "$folder/key" -storepass stand-in -alias stand-in -keyalg RSA \
  -dname CN=stand-in 2> /dev/null
"$tools/apksigner" sign --ks "$folder/key" --ks-pass pass:stand-in "$folder/aligned.apk"
adb install -r "$folder/aligned.apk"
