#!/usr/bin/env bash
# Runs the tests of tests/device inside the app on the running emulator.
set -euo pipefail
app=app.grabmux.dev
mkdir -p test-results
log=test-results/device-tests.txt
node scripts/emulator/video-server.mjs > test-results/video-server.txt 2>&1 &
server=$!
trap 'kill $server' EXIT
adb shell am force-stop "$app"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity" -a android.intent.action.VIEW -d grabmux://device-tests > /dev/null
for _ in $(seq 300); do
  adb logcat -d -v raw -s ReactNativeJS:V > "$log" || true
  grep -q 'DEVICE-TEST {"end":true' "$log" && break
  # Without the app there will be no more results.
  adb shell pidof "$app" > /dev/null || break
  sleep 2
done
adb logcat -d > test-results/device-logcat.txt
node scripts/emulator/report.mjs "$log" || { grep -E 'AndroidRuntime|DEBUG  ' test-results/device-logcat.txt | tail -40; exit 1; }
