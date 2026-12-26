#!/usr/bin/env bash
# The tests on the running emulator. A failure in one group does not hide the results of the next.
# Each part has an emulator of its own on GitHub, so that they run side by side:
#   run-all.sh app         the tests inside the app, then the app as a whole
#   run-all.sh functions   its functions, one by one
#   run-all.sh others      lists, motion, watching, the connection and the statuses of WhatsApp
#   run-all.sh updates     updates from earlier versions
#   run-all.sh             all of them except the updates, one after the other
failed=0
part="${1:-all}"
case "$part" in
  app | functions | others | updates | all) ;;
  *)
    echo "There is no part called $part"
    exit 1
    ;;
esac
has() { [ "$part" = "$1" ] || [ "$part" = all ]; }

bash scripts/emulator/open-app.sh || exit 1
if [ "$part" = updates ]; then exec node scripts/emulator/update-tests.mjs; fi
if has app; then
  bash scripts/emulator/device-tests.sh || failed=1
  node scripts/emulator/app-tests.mjs || failed=1
else
  # Nothing after it could work.
  node scripts/emulator/first-start.mjs || exit 1
fi
if has functions; then
  node scripts/emulator/function-tests.mjs || failed=1
fi
if has others; then
  node scripts/emulator/list-tests.mjs || failed=1
  node scripts/emulator/motion-tests.mjs || failed=1
  node scripts/emulator/watch-tests.mjs || failed=1
  node scripts/emulator/connection-tests.mjs || failed=1
  node scripts/emulator/status-tests.mjs || failed=1
  # Only when somebody asks for it in the message of a commit. It does not count as a failure, because
  # YouTube often refuses the addresses of data centres.
  if [ "${REAL_VIDEO:-}" = true ]; then node scripts/emulator/real-video.mjs || true; fi
  if [ "${SPEED:-}" = true ]; then bash scripts/emulator/speed.sh || true; fi
fi
exit $failed
