#!/usr/bin/env bash
# Builds the programs that download videos, for one kind of processor:
#   scripts/engine/build.sh arm64-v8a   (phones)
#   scripts/engine/build.sh x86_64      (the emulator)
#   scripts/engine/build.sh host        (FFmpeg and QuickJS for tests on this Linux computer)
# The result is in engine/. It needs the NDK of Android, except for "host".
set -euo pipefail

abi=${1:?Name the processor}
here=$(cd "$(dirname "$0")" && pwd)
mobile=$(cd "$here/../.." && pwd)
work=$mobile/engine/work
libs=$mobile/engine/jniLibs/$abi
assets=$mobile/engine/assets/$abi
licences=$mobile/engine/licences
[ "$abi" != host ] || libs=$mobile/engine/host assets=$work/host
sources=$work/sources
build=$work/$abi
source "$here/ffmpeg-options.sh"
mkdir -p "$sources" "$build" "$libs" "$assets" "$licences"
jobs=$(nproc)

version() { node -p "require('$mobile/engines.json')['$1'].version"; }
fetch() { node "$here/fetch.mjs" "$@"; }
unpack() { # name: a clean copy of the sources
  mkdir -p "$build/$1"
  tar xzf "$sources/$1.tar.gz" -C "$build/$1" --strip-components=1
}

case $abi in
  arm64-v8a) triple=aarch64-linux-android arch=aarch64 cpu=armv8-a ;;
  x86_64) triple=x86_64-linux-android arch=x86_64 cpu=x86-64 ;;
  host) ;;
  *) echo "Unknown processor $abi" >&2 && exit 1 ;;
esac
if [ "$abi" = host ]; then
  CC=cc AR=ar STRIP=strip link=() threads=-lpthread
else
  api=29 # Android 10
  ndk=${ANDROID_NDK:-$ANDROID_HOME/ndk/29.0.14206865}
  tools=$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin
  CC=$tools/$triple$api-clang AR=$tools/llvm-ar STRIP=$tools/llvm-strip
  threads= # Part of the C library of Android.
  # Newer phones have memory pages of 16 KB.
  link=(-Wl,-z,max-page-size=16384)
fi

echo "--- QuickJS"
fetch quickjs "$sources/quickjs.tar.gz"
if [ ! -f "$libs/libgrabmux_qjs.so" ]; then
  unpack quickjs
  (
    cd "$build/quickjs"
    # This file is made by a program that runs on this computer.
    make -j"$jobs" qjsc repl.c > make.log 2>&1 || { tail -30 make.log; exit 1; }
    "$CC" -O2 -flto -fPIE -pie -fwrapv -funsigned-char -D_GNU_SOURCE \
      "-DCONFIG_VERSION=\"$(cat VERSION)\"" \
      qjs.c repl.c quickjs.c quickjs-libc.c dtoa.c libregexp.c libunicode.c cutils.c \
      -o qjs-app -lm -ldl $threads "${link[@]}"
    "$STRIP" qjs-app
    cp qjs-app "$libs/libgrabmux_qjs.so"
    cp LICENSE "$licences/quickjs.txt"
  )
fi

echo "--- Runner"
"$CC" -O2 -Wall -Werror -fPIE -pie "$here/runner.c" -o "$libs/libgrabmux_run.so" "${link[@]}"
"$STRIP" "$libs/libgrabmux_run.so"

echo "--- FFmpeg"
fetch ffmpeg "$sources/ffmpeg.tar.gz"
if [ ! -f "$libs/libgrabmux_ffmpeg.so" ]; then
  unpack ffmpeg
  (
    cd "$build/ffmpeg"
    version ffmpeg > VERSION
    export GIT_DIR=/nonexistent # Otherwise it takes the version of Grabmux.
    target=()
    if [ "$abi" != host ]; then
      target=(--target-os=android --enable-cross-compile --arch="$arch" --cpu="$cpu" --enable-pic
        --cc="$CC" --cxx="$CC++" --ar="$AR" --nm="$tools/llvm-nm" --ranlib="$tools/llvm-ranlib"
        --strip="$STRIP" --extra-ldflags="${link[*]}")
      # The emulator is only for tests, so it does without the fast parts in assembly.
      [ "$abi" != x86_64 ] || target+=(--disable-x86asm)
    fi
    ./configure --prefix="$build/ffmpeg-out" "${target[@]}" "${FFMPEG_OPTIONS[@]}" > configure.log 2>&1 ||
      { tail -30 configure.log ffbuild/config.log; exit 1; }
    grep -E '^License:' configure.log
    grep -qE '^License: LGPL version 2.1 or later' configure.log
    make -j"$jobs" > make.log 2>&1 || { grep -iE 'error|undefined' make.log | head -30; exit 1; }
    make install > /dev/null 2>&1
    # A misspelled part would only be missing, without a word.
    for part in $(printf '%s\n' "${FFMPEG_OPTIONS[@]}" | sed -n 's/^--enable-\(encoder\|decoder\|muxer\|demuxer\|filter\|protocol\)=\(.*\)/\1:\2/p'); do
      for name in $(tr ',' ' ' <<< "${part#*:}"); do
        grep -qiE "^#define CONFIG_${name}_${part%%:*} 1" config_components.h ||
          { echo "FFmpeg has no ${part%%:*} $name"; exit 1; }
      done
    done
    cp "$build/ffmpeg-out/bin/ffmpeg" "$libs/libgrabmux_ffmpeg.so"
    cp "$build/ffmpeg-out/bin/ffprobe" "$libs/libgrabmux_ffprobe.so"
    cp -L "$build"/ffmpeg-out/lib/lib{avcodec,avfilter,avformat,avutil,swresample,swscale}.so* "$libs/"
    "$STRIP" --strip-unneeded "$libs"/lib*.so*
    cp COPYING.LGPLv2.1 "$licences/ffmpeg.txt"
  )
fi

fetch yt-dlp "$mobile/engine/assets/common/yt-dlp"
fetch yt-dlp:licence "$licences/yt-dlp.txt"
[ "$abi" != host ] || exit 0

echo "--- Python"
fetch python "$sources/python-$abi.tar.gz" "$abi"
if [ ! -f "$assets/python-$abi.zip" ]; then
  rm -rf "$build/python" && mkdir -p "$build/python"
  tar xzf "$sources/python-$abi.tar.gz" -C "$build/python"
  prefix=$(dirname "$(find "$build/python" -type d -path '*/lib/python3.14' | head -1)")/..
  prefix=$(cd "$prefix" && pwd)
  "$CC" -O2 -fPIE -pie "$here/launcher.c" -I"$prefix/include/python3.14" -L"$prefix/lib" \
    -lpython3.14 -o "$libs/libgrabmux_python.so" "${link[@]}"
  cp "$prefix"/lib/lib*.so "$libs/"
  "$STRIP" "$libs/libgrabmux_python.so"
  python3.14 "$here/pack-python.py" "$prefix/lib/python3.14" "$assets/python-$abi.zip"
  cp "$prefix/lib/python3.14/LICENSE.txt" "$licences/python.txt"
fi
ls -l "$libs" "$assets"
