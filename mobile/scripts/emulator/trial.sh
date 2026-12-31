#!/usr/bin/env bash
bash scripts/emulator/more-memory.sh || exit 1
bash scripts/emulator/open-app.sh || exit 1
adb shell settings put secure accessibility_interactive_ui_timeout_ms 600000
node scripts/emulator/first-start.mjs || exit 1
node scripts/emulator/button-tests.mjs
