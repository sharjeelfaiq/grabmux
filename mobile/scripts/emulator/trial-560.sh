#!/usr/bin/env bash
failed=0
bash scripts/emulator/more-memory.sh || exit 1
bash scripts/emulator/open-app.sh || exit 1
adb shell settings put secure accessibility_interactive_ui_timeout_ms 600000
adb shell settings put secure stylus_handwriting_enabled 0
bash scripts/emulator/device-tests.sh || failed=1
node scripts/emulator/first-start.mjs || exit 1
node scripts/emulator/name-tests.mjs || failed=1
exit $failed
