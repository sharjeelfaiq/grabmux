#!/usr/bin/env bash
# Makes the small app of the trial with the tools of Android alone: trial/out/trial.apk
set -euo pipefail
cd "$(dirname "$0")"
sdk=$ANDROID_HOME
platform=$(ls -d "$sdk"/platforms/android-3[6-9]* | sort -V | head -1)
tools=$(ls -d "$sdk"/build-tools/3[56]* | sort -V | tail -1)
ndk=$sdk/ndk/29.0.14206865/toolchains/llvm/prebuilt/linux-x86_64/bin
echo "$platform $tools"
rm -rf out && mkdir -p out/assets/clips out/lib/x86_64 out/classes
engine=../mobile/engine/jniLibs/x86_64
cp "$engine"/*.so out/lib/x86_64/
"$ndk/x86_64-linux-android29-clang" -O2 -Wall -fPIE -pie -DPROGRAM native/probe.c -o out/lib/x86_64/libprobe.so
"$ndk/x86_64-linux-android29-clang" -O2 -Wall -fPIC -shared native/run.c native/probe.c -o out/lib/x86_64/libtrial.so

clips=out/assets/clips
make() { ffmpeg -nostdin -v error -y "$@"; }
picture=(-f lavfi -i 'testsrc2=size=1280x720:rate=30:duration=20')
sound=(-f lavfi -i 'sine=frequency=440:duration=20')
make "${picture[@]}" -c:v libx264 -pix_fmt yuv420p -g 60 -b:v 2M $clips/video.mp4
make "${sound[@]}" -c:a aac $clips/sound.m4a
make -i $clips/video.mp4 -i $clips/sound.m4a -c copy $clips/end.mp4
make -i $clips/end.mp4 -c copy -movflags +faststart $clips/front.mp4
make -i $clips/end.mp4 -c copy -f mpegts $clips/clip.ts
make "${picture[@]}" "${sound[@]}" -t 5 -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -c:a libopus $clips/clip.webm
ls -l $clips

"$tools/aapt2" link -o out/app.zip --manifest AndroidManifest.xml -I "$platform/android.jar" -A out/assets
javac -nowarn -source 17 -target 17 -cp "$platform/android.jar" -d out/classes $(find java -name '*.java')
"$tools/d8" --min-api 29 --lib "$platform/android.jar" --output out $(find out/classes -name '*.class')
(cd out && zip -q app.zip classes.dex && zip -qr app.zip lib)
"$tools/zipalign" -f 4 out/app.zip out/aligned.apk
keytool -genkeypair -keystore out/key -storepass trial-only -alias trial -keyalg RSA -validity 30 -dname CN=trial 2> /dev/null
"$tools/apksigner" sign --ks out/key --ks-pass pass:trial-only --out out/trial.apk out/aligned.apk
ls -l out/trial.apk
echo '--- sizes of the programs'
ls -l out/lib/x86_64
