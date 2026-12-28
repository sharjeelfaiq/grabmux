#!/usr/bin/env bash
# Installs the app on the running emulator, opens it once and looks for its first screen.
set -euo pipefail
app=app.grabmux.dev
# The button beside the bar, which only the main pages have.
first='="Paste"'
mkdir -p test-results
adb install -r dist/grabmux-test-emulator.apk
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
# Another app of the phone can crash or hang, and Android then asks about it above everything. A question
# about Grabmux itself stays, and then its first screen is not found.
close_other_crash() {
  local screen=test-results/screen.xml place
  grep -qE 'text="[^"]+ (keeps stopping|has stopped|isn[^ ]+t responding)"' "$screen" || return 0
  if grep -qE 'text="Grabmux[^"]* (keeps|has|isn)' "$screen"; then return 0; fi
  place=$(sed -nE 's/.*id\/aerr_close"[^>]*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/p' "$screen")
  [ -n "$place" ] || return 0
  read -r left top right bottom <<< "$place"
  adb shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
}
for _ in $(seq 30); do
  adb exec-out uiautomator dump /dev/tty > test-results/screen.xml 2>/dev/null || true
  grep -q "$first" test-results/screen.xml && break
  close_other_crash
  sleep 2
done
adb exec-out screencap -p > test-results/start.png
# Only for people to read. Android sometimes ends this early, which says nothing about the app.
adb logcat -d > test-results/logcat.txt || echo 'The log of Android is not complete.'
# The connection to the emulator can break for a moment. An app that has crashed is still missed below.
timeout 60 adb wait-for-device
grep -q "$first" test-results/screen.xml || { grep -E 'AndroidRuntime|ReactNative|DEBUG' test-results/logcat.txt | tail -60; exit 1; }
adb shell pidof "$app"
