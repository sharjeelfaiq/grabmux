#!/usr/bin/env bash
# Installs an app with the name of another one, so that Grabmux finds it on the emulator. It is empty, or shows a page.
#   stand-in.sh com.whatsapp
#   stand-in.sh com.whatsapp StandIn.java
set -euo pipefail
sdk=${ANDROID_HOME:?}
tools=$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
platform=$(find "$sdk/platforms" -name android.jar | sort -V | tail -1)
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
has_code=false page=
if [ -n "${2:-}" ]; then
  has_code=true
  page='<activity android:name="standin.StandIn" android:exported="true" android:launchMode="singleTask" />'
  javac -nowarn -source 11 -target 11 -cp "$platform" -d "$folder/classes" "$2"
  find "$folder/classes" -name '*.class' -exec "$tools/d8" --lib "$platform" --min-api 29 --output "$folder" {} +
fi
cat > "$folder/AndroidManifest.xml" <<XML
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="$1">
  <application android:hasCode="$has_code" android:label="Stand-in">$page</application>
</manifest>
XML
"$tools/aapt2" link -o "$folder/app.apk" --manifest "$folder/AndroidManifest.xml" -I "$platform" \
  --min-sdk-version 29 --target-sdk-version 35 --version-code 1 --version-name 1
if [ -n "$page" ]; then (cd "$folder" && zip -q app.apk classes.dex); fi
"$tools/zipalign" -f 4 "$folder/app.apk" "$folder/aligned.apk"
keytool -genkeypair -keystore "$folder/key" -storepass stand-in -alias stand-in -keyalg RSA \
  -dname CN=stand-in 2> /dev/null
"$tools/apksigner" sign --ks "$folder/key" --ks-pass pass:stand-in "$folder/aligned.apk"
adb install -r "$folder/aligned.apk"
