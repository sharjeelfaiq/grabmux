#!/usr/bin/env bash
# The emulator tells Android how much memory an app may have. Android 10 sometimes hears it only after it has begun, and
# then gives each app, and also itself, 16 MB. An update that Google sends to the phone needs more, and the whole system
# ended in the middle of a test. The setting looks right by then, so Android 10 always starts once more here.
set -e
[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -gt 29 ] && exit 0

# The first try can come before the emulator listens, although Android has started.
for try in 1 2 3 4 5; do
  adb wait-for-device && adb root && break
  [ "$try" = 5 ] && exit 1
  sleep 3
done
adb wait-for-device
adb shell stop
adb shell 'setprop sys.boot_completed 0; setprop dalvik.vm.heapsize 512m; setprop dalvik.vm.heapgrowthlimit 256m'
adb shell start
for _ in $(seq 90); do
  [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && break
  sleep 2
done
[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] || {
  echo "Android did not start again with more memory"
  exit 1
}
adb shell 'input keyevent 82; wm dismiss-keyguard'
# The tests are for a phone on which nobody has such rights.
adb unroot
adb wait-for-device
echo "Each app may have $(adb shell getprop dalvik.vm.heapgrowthlimit) of memory now"
