#!/usr/bin/env bash
# Installs the app on the running emulator, opens it once and looks for its first screen.
set -euo pipefail
app=app.grabmux.dev
# The field for a link, which only the first screen has.
first='content-desc="Video link"'
mkdir -p test-results
adb install -r dist/grabmux-test-emulator.apk
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
for _ in $(seq 30); do
  adb exec-out uiautomator dump /dev/tty > test-results/screen.xml 2>/dev/null || true
  grep -q "$first" test-results/screen.xml && break
  sleep 2
done
adb exec-out screencap -p > test-results/start.png
# Only for people to read. Android sometimes ends this early, which says nothing about the app.
adb logcat -d > test-results/logcat.txt || echo 'The log of Android is not complete.'
grep -q "$first" test-results/screen.xml || { grep -E 'AndroidRuntime|ReactNative|DEBUG' test-results/logcat.txt | tail -60; exit 1; }
adb shell pidof "$app"
