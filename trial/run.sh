#!/usr/bin/env bash
# Runs the trial on the emulator and writes all it says into the log of the job.
cd "$(dirname "$0")"
(cd out/assets/clips && exec python3 -m http.server 8765 > ../../server.log 2>&1) &
server=$!
adb logcat -G 8M
adb logcat -c
adb install -g out/trial.apk || exit 1
sleep 45 # Android does a lot after its first start, which would disturb the times.
adb shell am start -W -n app.grabmux.trial/.TrialActivity
for _ in $(seq 150); do
  adb logcat -d -s TRIAL | grep -q 'TRIAL END' && break
  sleep 2
done
echo '=================== RESULTS'
adb logcat -d -v raw -s TRIAL
echo '=================== DENIALS (logcat)'
adb logcat -d | grep -E 'avc: +denied' | grep -E 'isolated|app.grabmux.trial|untrusted_app' | sed -E 's/^.*avc:/avc:/; s/(pid|ino|app)=[^ ]+ ?//g' | sort | uniq -c | sort -rn | head -80
echo '=================== CRASHES'
adb logcat -d -b crash | tail -60
echo '=================== OTHER WORDS'
adb logcat -d | grep -iE 'seccomp|linker *:|isolated' | grep -v 'avc:' | tail -30
adb root > /dev/null; sleep 5; adb wait-for-device
echo '=================== DENIALS (kernel)'
adb shell dmesg | grep -E 'avc: +denied' | grep -E 'isolated|untrusted_app' | sed -E 's/^.*avc:/avc:/; s/(pid|ino|app)=[^ ]+ ?//g' | sort | uniq -c | sort -rn | head -40
echo '=================== POLICY'
adb shell getenforce
adb pull /sys/fs/selinux/policy out/policy > /dev/null
for rule in 'apk_data_file file' 'shell_exec file' 'system_file file' 'toolbox_exec file' 'app_data_file file' 'appdomain_tmpfs file' 'mediaserver_service service_manager' 'untrusted_app tcp_socket' 'untrusted_app fd'; do
  read -r target class <<< "$rule"
  echo "isolated_app -> $rule"
  sesearch -A -s isolated_app -t "$target" -c "$class" out/policy | sed 's/^/    /' | head -12
done
echo 'isolated_app -> its own sockets'
sesearch -A -s isolated_app -t isolated_app -c tcp_socket out/policy
sesearch -A -s isolated_app -t isolated_app -c udp_socket out/policy
kill $server
adb logcat -d -s TRIAL | grep -q 'TRIAL END'
