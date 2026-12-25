#!/usr/bin/env bash
# Measures the parts of reading a video in the app on the running emulator. By hand only, with
# [speed] in the message of a commit.
set -euo pipefail
app=app.grabmux.dev
adb shell am force-stop "$app"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity" -a android.intent.action.VIEW -d grabmux://device-speed > /dev/null
for _ in $(seq 150); do
  adb logcat -d -v raw -s ReactNativeJS:V | grep 'DEVICE-SPEED' > test-results/speed.txt || true
  grep -q 'DEVICE-SPEED end' test-results/speed.txt && break
  sleep 2
done
cat test-results/speed.txt
