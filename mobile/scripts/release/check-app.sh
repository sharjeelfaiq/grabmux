#!/usr/bin/env bash
# Looks into a signed app file before it is offered to anyone.
#   check-app.sh <app file> <version> [app.grabmux.dev for a test build]
set -euo pipefail
app=${3:-app.grabmux}
tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
facts=$("$tools/aapt2" dump badging "$1")
has() { grep -qF -- "$1" <<< "$facts" || { echo "Missing in the app: $1"; exit 1; }; }
has "package: name='$app'"
has "versionName='$2'"
has "minSdkVersion:'29'"
has "native-code: 'arm64-v8a'"
! grep -q application-debuggable <<< "$facts" || { echo 'The app can be debugged'; exit 1; }

# Only these. A package that asks for more must be noticed.
expected="android.permission.ACCESS_NETWORK_STATE
android.permission.FOREGROUND_SERVICE
android.permission.FOREGROUND_SERVICE_DATA_SYNC
android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK
android.permission.INTERNET
android.permission.POST_NOTIFICATIONS
android.permission.POST_PROMOTED_NOTIFICATIONS
android.permission.RECEIVE_BOOT_COMPLETED
android.permission.REQUEST_INSTALL_PACKAGES
android.permission.RUN_USER_INITIATED_JOBS
android.permission.SCHEDULE_EXACT_ALARM
android.permission.WAKE_LOCK
$app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"
found=$(sed -n "s/^uses-permission: name='\([^']*\)'.*/\1/p" <<< "$facts" | sort -u)
diff <(echo "$expected") <(echo "$found") || { echo 'The permissions are not the expected ones'; exit 1; }
echo "ok   $1 is Grabmux $2 with $(wc -l <<< "$found") permissions"
