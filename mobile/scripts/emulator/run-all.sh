#!/usr/bin/env bash
# All tests on the running emulator. A failure in one part does not hide the results of the next.
failed=0
bash scripts/emulator/open-app.sh || exit 1
bash scripts/emulator/device-tests.sh || failed=1
node scripts/emulator/app-tests.mjs || failed=1
node scripts/emulator/function-tests.mjs || failed=1
exit $failed
