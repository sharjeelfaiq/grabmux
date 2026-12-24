#!/usr/bin/env bash
# Tries make-key.sh and sign.sh with a key that is thrown away afterwards.
#   test-signing.sh <app file>
set -euo pipefail
here=$(dirname "$0")
folder=$(mktemp -d)
trap 'rm -r "$folder"' EXIT
fail() { echo "FAILED: $1"; exit 1; }

export GRABMUX_KEY_PASSWORD='only for this test 1'
bash "$here/make-key.sh" "$folder/key" > /dev/null
! bash "$here/make-key.sh" "$folder/key" > /dev/null || fail 'a second key replaced the first one'
! bash "$here/make-key.sh" "$here/key" > /dev/null || fail 'the key was made inside the repository'
! GRABMUX_KEY_PASSWORD=short bash "$here/make-key.sh" "$folder/other" > /dev/null || fail 'a short password was accepted'

cp "$here/sign.sh" "$folder/"
cp "$folder/key/certificate-sha256.txt" "$folder/"
ANDROID_KEY=$(cat "$folder/key/ANDROID_KEY.txt")
export ANDROID_KEY
ANDROID_KEY_PASSWORD=$GRABMUX_KEY_PASSWORD bash "$folder/sign.sh" "$1" "$folder/signed.apk"
[ -s "$folder/signed.apk" ] || fail 'there is no signed app'

! ANDROID_KEY_PASSWORD='another password' bash "$folder/sign.sh" "$1" "$folder/no.apk" 2> /dev/null || fail 'a wrong password was accepted'
! ANDROID_KEY='' ANDROID_KEY_PASSWORD=x bash "$folder/sign.sh" "$1" "$folder/no.apk" 2> /dev/null || fail 'it went on without a key'
echo 0000 > "$folder/certificate-sha256.txt"
! ANDROID_KEY_PASSWORD=$GRABMUX_KEY_PASSWORD bash "$folder/sign.sh" "$1" "$folder/no.apk" > /dev/null || fail 'another key was accepted'
[ ! -e "$folder/no.apk" ] || fail 'an app with the wrong key was left behind'
echo 'ok   the key can be made, signs the app, and a wrong key is refused'
