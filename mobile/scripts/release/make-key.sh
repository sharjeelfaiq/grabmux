#!/usr/bin/env bash
# Makes the key that signs the Android app. Only the owner runs this, once, in Git Bash on
# their own PC. docs/android/signing.md explains each step.
#   bash mobile/scripts/release/make-key.sh [folder]
set -euo pipefail
# Git Bash would take the name below for a folder.
export MSYS_NO_PATHCONV=1
folder=${1:-$HOME/grabmux-key}
key="$folder/grabmux-release.p12"

if [ -e "$key" ]; then
  echo "There is a key already: $key"
  echo "Keep it. An app that was signed with it can only be updated with the same key."
  exit 1
fi
if git -C "$(dirname "$folder")" rev-parse --is-inside-work-tree > /dev/null 2>&1; then
  echo "This folder is inside a Git repository, where the key could be uploaded. Choose another one."
  exit 1
fi

if [ -z "${GRABMUX_KEY_PASSWORD:-}" ]; then
  echo "Choose a password for the key, with at least 12 characters. Nothing shows while you type."
  read -rsp 'Password: ' GRABMUX_KEY_PASSWORD; echo
  read -rsp 'The same again: ' again; echo
  [ "$GRABMUX_KEY_PASSWORD" = "$again" ] || { echo 'These two are different. Start again.'; exit 1; }
fi
[ "${#GRABMUX_KEY_PASSWORD}" -ge 12 ] || { echo 'This password is too short. Start again.'; exit 1; }
export GRABMUX_KEY_PASSWORD

mkdir -p "$folder"
umask 077
# The key itself is never written without its password.
# Without folders in the names, because Windows and Git Bash write them differently.
cd "$folder"
openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -subj '/CN=Grabmux' \
  -passout env:GRABMUX_KEY_PASSWORD -keyout key.pem -out certificate.pem 2> /dev/null
openssl pkcs12 -export -name grabmux -inkey key.pem -in certificate.pem \
  -passin env:GRABMUX_KEY_PASSWORD -passout env:GRABMUX_KEY_PASSWORD -out grabmux-release.p12
rm key.pem
openssl base64 -A -in grabmux-release.p12 -out ANDROID_KEY.txt
openssl x509 -in certificate.pem -noout -fingerprint -sha256 |
  sed 's/.*=//; s/://g' | tr 'A-F' 'a-f' > certificate-sha256.txt

echo
echo "The key is ready in $folder"
echo "  grabmux-release.p12     the key. Copy it to two safe places, and never share it"
echo "  ANDROID_KEY.txt         the same as text, for GitHub. Delete this file afterwards"
echo "  certificate-sha256.txt  not secret. It goes into the repository"
