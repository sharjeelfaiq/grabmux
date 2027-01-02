#!/usr/bin/env bash
# Installs an app with the name of another one, so that Grabmux finds it on the emulator. It is empty, or it takes the
# files that Grabmux hands to it.
#   stand-in.sh com.whatsapp
#   stand-in.sh com.google.android.apps.docs takes-files
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
sdk=${ANDROID_HOME:?}
tools=$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 | sort -V | tail -1)
platform=$(find "$sdk/platforms" -name android.jar | sort -V | tail -1)
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
application='<application android:hasCode="false" android:label="Stand-in" />'
if [ "${2:-}" = takes-files ]; then
  application='<application android:label="Stand-in">
    <activity android:name="app.grabmux.standin.Taker" android:exported="true">
      <intent-filter>
        <action android:name="android.intent.action.SEND" />
        <action android:name="android.intent.action.SEND_MULTIPLE" />
        <category android:name="android.intent.category.DEFAULT" />
        <data android:mimeType="*/*" />
      </intent-filter>
    </activity>
  </application>'
fi
cat > "$folder/AndroidManifest.xml" <<XML
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="$1">
  $application
</manifest>
XML
"$tools/aapt2" link -o "$folder/app.apk" --manifest "$folder/AndroidManifest.xml" -I "$platform" \
  --min-sdk-version 29 --target-sdk-version 35 --version-code 1 --version-name 1
if [ "${2:-}" = takes-files ]; then
  javac --release 11 -classpath "$platform" -d "$folder/classes" "$here/Taker.java"
  find "$folder/classes" -name '*.class' -exec \
    "$tools/d8" --release --min-api 29 --lib "$platform" --output "$folder" {} +
  (cd "$folder" && zip -q app.apk classes.dex)
fi
"$tools/zipalign" -f 4 "$folder/app.apk" "$folder/aligned.apk"
keytool -genkeypair -keystore "$folder/key" -storepass stand-in -alias stand-in -keyalg RSA \
  -dname CN=stand-in 2> /dev/null
"$tools/apksigner" sign --ks "$folder/key" --ks-pass pass:stand-in "$folder/aligned.apk"
adb install -r "$folder/aligned.apk"
