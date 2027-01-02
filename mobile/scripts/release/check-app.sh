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

# Only these. A package that asks for more must be noticed. Behind a name stands where it ends: without that, the
# newest phones would ask for the location, too.
expected="android.permission.ACCESS_COARSE_LOCATION maxSdkVersion='32'
android.permission.ACCESS_FINE_LOCATION maxSdkVersion='32'
android.permission.ACCESS_NETWORK_STATE
android.permission.ACCESS_WIFI_STATE
android.permission.CHANGE_WIFI_STATE
android.permission.FOREGROUND_SERVICE
android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE
android.permission.FOREGROUND_SERVICE_DATA_SYNC
android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK
android.permission.INTERNET
android.permission.NEARBY_WIFI_DEVICES usesPermissionFlags='neverForLocation'
android.permission.POST_NOTIFICATIONS
android.permission.POST_PROMOTED_NOTIFICATIONS
android.permission.RECEIVE_BOOT_COMPLETED
android.permission.REQUEST_INSTALL_PACKAGES
android.permission.RUN_USER_INITIATED_JOBS
android.permission.SCHEDULE_EXACT_ALARM
android.permission.WAKE_LOCK
$app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"
found=$(sed -n "s/^uses-permission: name='\([^']*\)'/\1/p" <<< "$facts" | sort -u)
# Whatever a permission needs has to be optional, or shops would hide the app from devices without it.
! grep -E "^ *uses-(implied-)?feature: name='android.hardware.(wifi|location)" <<< "$facts" ||
  { echo 'The app demands parts that not every device has'; exit 1; }
diff <(echo "$expected") <(echo "$found") || { echo 'The permissions are not the expected ones'; exit 1; }
echo "ok   $1 is Grabmux $2 with $(wc -l <<< "$found") permissions"
