#!/usr/bin/env bash
# The tests on the running emulator. A failure in one group does not hide the results of the next.
# Each part has an emulator of its own on GitHub, so that they run side by side:
#   run-all.sh app         the tests inside the app, then the app as a whole, and opened again and again
#   run-all.sh functions   its functions, one by one, the names of videos, the lines of the icon, the notifications and shared links
#   run-all.sh touches     lists, motion and what a finger can do
#   run-all.sh others      choosing, another order, a long list, watching, listening, the connection, the statuses of WhatsApp and Google Drive
#   run-all.sh drive       only Google Drive, for a phone without it: an app with its name takes the files
#   run-all.sh updates     updates from earlier versions, then sending between the phone and a PC, and strangers at its door
#   run-all.sh             all of them except this last part, one after the other
failed=0
part="${1:-all}"
case "$part" in
  app | functions | touches | others | drive | updates | all) ;;
  *)
    echo "There is no part called $part"
    exit 1
    ;;
esac
has() { [ "$part" = "$1" ] || [ "$part" = all ]; }

bash scripts/emulator/more-memory.sh || exit 1
bash scripts/emulator/open-app.sh || exit 1
# As somebody who has asked Android for more time to act, because a virtual phone is slow. Otherwise the buttons above
# a video leave before a test finds them. watch-tests.mjs also tries it without this.
adb shell settings put secure accessibility_interactive_ui_timeout_ms 600000
# The keyboard would explain writing with a pen in a window of its own, which takes the letters of the tests.
adb shell settings put secure stylus_handwriting_enabled 0
if [ "$part" = updates ]; then
  node scripts/emulator/update-tests.mjs || failed=1
  node scripts/emulator/first-start.mjs || exit 1
  node scripts/emulator/send-tests.mjs || failed=1
  node scripts/emulator/stranger-tests.mjs || failed=1
  exit $failed
fi
if has app; then
  bash scripts/emulator/device-tests.sh || failed=1
  node scripts/emulator/app-tests.mjs || failed=1
  # It leaves the app as just installed, so it comes last.
  node scripts/emulator/reopen-tests.mjs || failed=1
fi
if [ "$part" != app ]; then
  # Nothing after it could work.
  node scripts/emulator/first-start.mjs || exit 1
fi
if has functions; then
  node scripts/emulator/function-tests.mjs || failed=1
  node scripts/emulator/name-tests.mjs || failed=1
  node scripts/emulator/shortcut-tests.mjs || failed=1
  node scripts/emulator/notice-tests.mjs || failed=1
  # Its last test begins as just installed, so it comes last.
  node scripts/emulator/share-tests.mjs || failed=1
fi
if has touches; then
  node scripts/emulator/list-tests.mjs || failed=1
  node scripts/emulator/motion-tests.mjs || failed=1
  node scripts/emulator/swipe-tests.mjs || failed=1
  node scripts/emulator/swipe-back-tests.mjs || failed=1
  node scripts/emulator/pull-tests.mjs || failed=1
  node scripts/emulator/catch-tests.mjs || failed=1
  node scripts/emulator/touch-tests.mjs || failed=1
  node scripts/emulator/grow-tests.mjs || failed=1
  node scripts/emulator/travel-tests.mjs || failed=1
fi
if has others; then
  node scripts/emulator/choose-tests.mjs || failed=1
  node scripts/emulator/reorder-tests.mjs || failed=1
  node scripts/emulator/long-list-tests.mjs || failed=1
  node scripts/emulator/watch-tests.mjs || failed=1
  node scripts/emulator/listen-tests.mjs || failed=1
  node scripts/emulator/connection-tests.mjs || failed=1
  node scripts/emulator/status-tests.mjs || failed=1
  # Only when somebody asks for it in the message of a commit. It does not count as a failure, because
  # YouTube often refuses the addresses of data centres.
  if [ "${REAL_VIDEO:-}" = true ]; then node scripts/emulator/real-video.mjs || true; fi
  if [ "${SPEED:-}" = true ]; then bash scripts/emulator/speed.sh || true; fi
fi
if has others || has drive; then
  node scripts/emulator/drive-tests.mjs || failed=1
fi
exit $failed
