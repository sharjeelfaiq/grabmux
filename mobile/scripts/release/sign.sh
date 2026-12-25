#!/usr/bin/env bash
# Signs an app file with the owner's key and checks the result.
#   ANDROID_KEY=<text> ANDROID_KEY_PASSWORD=<text> sign.sh <app file> <signed file>
# The key is in a file only while this runs, and no other program of the build sees it.
set -euo pipefail
input=$1
output=$2
: "${ANDROID_KEY:?There is no key. See docs/android/signing.md}"
: "${ANDROID_KEY_PASSWORD:?There is no password for the key. See docs/android/signing.md}"
export ANDROID_KEY_PASSWORD
tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)

private=$(mktemp -d)
trap 'rm -r "$private"' EXIT
chmod 700 "$private"
printf '%s' "$ANDROID_KEY" | base64 --decode > "$private/key.p12"

# Replaces the signature that the build has put there.
"$tools/zipalign" -f -P 16 4 "$input" "$private/aligned.apk"
"$tools/apksigner" sign --ks "$private/key.p12" --ks-type PKCS12 --ks-key-alias grabmux \
  --ks-pass env:ANDROID_KEY_PASSWORD --v1-signing-enabled false --v4-signing-enabled false \
  --out "$output" "$private/aligned.apk"

used=$("$tools/apksigner" verify --print-certs "$output" |
  sed -n 's/.*certificate SHA-256 digest: //p' | sort -u)
echo "Signed with the certificate $used"
# Written into the repository once the owner has made the key. An app that is signed with
# another key could not update the installed ones.
known=$(dirname "$0")/certificate-sha256.txt
if [ -f "$known" ] && [ "$used" != "$(tr -d '[:space:]' < "$known")" ]; then
  echo "This is not the key of the earlier versions: $(cat "$known")"
  rm "$output"
  exit 1
fi
