#!/usr/bin/env bash
# All tests on the running emulator. A failure in one part does not hide the results of the next.
failed=0
bash scripts/emulator/open-app.sh || exit 1
bash scripts/emulator/device-tests.sh || failed=1
node scripts/emulator/app-tests.mjs || failed=1
node scripts/emulator/function-tests.mjs || failed=1
# Only when somebody asks for it in the message of a commit.
if [ "${REAL_VIDEO:-}" = true ]; then node scripts/emulator/real-video.mjs || failed=1; fi
exit $failed
