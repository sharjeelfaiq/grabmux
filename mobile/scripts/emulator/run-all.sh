#!/usr/bin/env bash
# The tests on the running emulator. A failure in one part does not hide the results of the next.
#   run-all.sh app       everything that the app does
#   run-all.sh updates   updates from earlier versions
failed=0
bash scripts/emulator/open-app.sh || exit 1
if [ "${1:-app}" = updates ]; then exec node scripts/emulator/update-tests.mjs; fi
bash scripts/emulator/device-tests.sh || failed=1
node scripts/emulator/app-tests.mjs || failed=1
node scripts/emulator/function-tests.mjs || failed=1
node scripts/emulator/list-tests.mjs || failed=1
node scripts/emulator/connection-tests.mjs || failed=1
node scripts/emulator/status-tests.mjs || failed=1
# Only when somebody asks for it in the message of a commit. It does not count as a failure, because
# YouTube often refuses the addresses of data centres.
if [ "${REAL_VIDEO:-}" = true ]; then node scripts/emulator/real-video.mjs || true; fi
if [ "${SPEED:-}" = true ]; then bash scripts/emulator/speed.sh || true; fi
exit $failed
