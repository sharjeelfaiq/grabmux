#!/usr/bin/env bash
# Starts a second virtual phone beside the running one, installs the app on both and lets them send to each other.
set -euo pipefail
export FIRST_PHONE=emulator-5556
second_phone=emulator-5554
# Both have the same version of Android.
api=$(adb -s "$second_phone" shell getprop ro.build.version.sdk | tr -d '\r')
mkdir -p test-results

echo no | avdmanager create avd --force --name first --package "system-images;android-$api;google_apis;x86_64" --device pixel_6
# Two phones share one computer, so this one is as small as it can be.
"$ANDROID_HOME/emulator/emulator" -avd first -port 5556 -memory 2048 -no-window -no-snapshot -no-audio -no-boot-anim \
  -gpu swiftshader_indirect > test-results/first-phone.txt 2>&1 &
emulator=$!
trap 'adb -s "$FIRST_PHONE" emu kill || kill $emulator' EXIT
for _ in $(seq 150); do
  [ "$(adb -s "$FIRST_PHONE" shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && break
  sleep 2
done
[ "$(adb -s "$FIRST_PHONE" shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || {
  echo "The first phone has not started"
  tail -40 test-results/first-phone.txt
  exit 1
}

for phone in "$FIRST_PHONE" "$second_phone"; do
  export ANDROID_SERIAL="$phone"
  adb shell 'input keyevent 82; settings put global window_animation_scale 0'
  adb shell 'settings put global transition_animation_scale 0; settings put global animator_duration_scale 0'
  bash scripts/emulator/more-memory.sh
  bash scripts/emulator/open-app.sh
  node scripts/emulator/first-start.mjs
done
node scripts/emulator/two-phones.mjs
