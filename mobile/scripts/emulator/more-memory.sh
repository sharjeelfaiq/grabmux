#!/usr/bin/env bash
# The emulator of today tells Android how much memory an app may have under a name that Android 10 does not know.
# Android then gives each app, and also itself, only 16 MB. An update that Google sends to the phone needs more, and
# the whole system ended in the middle of a test. So Android 10 gets here what the emulator meant to say.
set -e
[ -n "$(adb shell getprop dalvik.vm.heapsize | tr -d '\r')" ] && exit 0

adb root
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
