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

source "$here/packages.sh"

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
    # The player of YouTube is code of strangers. Without these two modules and the loader of others, it can
    # reach no file, program or network.
    sed -i -e '/js_init_module_\(std\|os\)(ctx/d' -e '/JS_SetModuleLoaderFunc2(rt/d' qjs.c
    if grep -E 'js_init_module_(std|os)\(|JS_SetModuleLoaderFunc2\(' qjs.c; then
      echo "QuickJS has changed, so its script could reach files"
      exit 1
    fi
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

# FFmpeg gets these libraries as parts of its own files.
parts=$build/parts
mkdir -p "$parts/lib/pkgconfig" "$parts/include"
export PKG_CONFIG_LIBDIR=$parts/lib/pkgconfig
quiet() { "$@" > "$build/part.log" 2>&1 || { tail -40 "$build/part.log"; exit 1; }; }
with_cmake() { # sources, options
  local target=()
  [ "$abi" = host ] || target=("-DCMAKE_TOOLCHAIN_FILE=$ndk/build/cmake/android.toolchain.cmake"
    "-DANDROID_ABI=$abi" "-DANDROID_PLATFORM=android-$api")
  quiet cmake -S "$1" -B "$1/out" "${target[@]}" -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
    -DCMAKE_POSITION_INDEPENDENT_CODE=ON "-DCMAKE_INSTALL_PREFIX=$parts" -DCMAKE_INSTALL_LIBDIR=lib "${@:2}"
  quiet cmake --build "$1/out" -j"$jobs" --target install
}

echo "--- LAME"
fetch lame "$sources/lame.tar.gz"
if [ ! -f "$parts/lib/libmp3lame.a" ]; then
  unpack lame
  (
    cd "$build/lame"
    target=()
    [ "$abi" = host ] || target=("--host=$triple" "RANLIB=$tools/llvm-ranlib")
    CC=$CC AR=$AR CFLAGS='-O2 -fPIC' quiet ./configure "${target[@]}" --prefix="$parts" \
      --disable-shared --disable-frontend --disable-decoder --disable-gtktest
    quiet make -j"$jobs" install
    cp COPYING "$licences/lame.txt"
  )
fi

echo "--- Opus"
fetch opus "$sources/opus.tar.gz"
if [ ! -f "$parts/lib/libopus.a" ]; then
  unpack opus
  echo "PACKAGE_VERSION=\"$(version opus)\"" > "$build/opus/package_version"
  with_cmake "$build/opus"
  cp "$build/opus/COPYING" "$licences/opus.txt"
fi

echo "--- libxml2"
fetch libxml2 "$sources/libxml2.tar.gz"
if [ ! -f "$parts/lib/libxml2.a" ]; then
  unpack libxml2
  options=()
  for part in CATALOG DEBUG HTML ICONV ISO8859X MODULES OUTPUT PATTERN PROGRAMS PUSH REGEXPS SAX1 TESTS VALID XINCLUDE XPATH; do
    options+=("-DLIBXML2_WITH_$part=OFF")
  done
  with_cmake "$build/libxml2" "${options[@]}"
  cp "$build/libxml2/Copyright" "$licences/libxml2.txt"
fi

echo "--- OpenSSL"
# Python for Android brings it, and FFmpeg uses the same files. This is only for its licence.
fetch openssl "$sources/openssl.tar.gz"
tar xzOf "$sources/openssl.tar.gz" "openssl-$(version openssl)/LICENSE.txt" > "$licences/openssl.txt"
if [ "$abi" != host ]; then
  fetch python "$sources/python-$abi.tar.gz" "$abi"
  if [ ! -d "$build/python" ]; then
    mkdir -p "$build/python.new"
    tar xzf "$sources/python-$abi.tar.gz" -C "$build/python.new"
    mv "$build/python.new" "$build/python"
  fi
  prefix=$(cd "$(find "$build/python" -type d -path '*/lib/python3.14' | head -1)/../.." && pwd)
  grep -q "OPENSSL_VERSION_STR \"$(version openssl)\"" "$prefix/include/openssl/opensslv.h" ||
    { echo 'Python has another OpenSSL than engines.json says'; exit 1; }
  cat > "$parts/lib/pkgconfig/openssl.pc" << END
Name: OpenSSL
Description: As it comes with Python for Android
Version: $(version openssl)
Libs: -L$prefix/lib -lssl_python -lcrypto_python
Cflags: -I$prefix/include
END
  FFMPEG_OPTIONS+=("${FFMPEG_ANDROID_OPTIONS[@]}")
fi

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
    ./configure --prefix="$build/ffmpeg-out" --extra-cflags="-I$parts/include" --extra-ldflags="-L$parts/lib" \
      --pkg-config=pkg-config --pkg-config-flags=--static "${target[@]}" "${FFMPEG_OPTIONS[@]}" > configure.log 2>&1 ||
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
if [ ! -f "$assets/python-$abi.zip" ]; then
  "$CC" -O2 -fPIE -pie "$here/launcher.c" -I"$prefix/include/python3.14" -L"$prefix/lib" \
    -lpython3.14 -o "$libs/libgrabmux_python.so" "${link[@]}"
  # Some libraries are there twice, as libssl.so and libssl_python.so. Python needs the second.
  for file in "$prefix"/lib/lib*.so; do
    [ -f "${file%.so}_python.so" ] || cp "$file" "$libs/"
  done
  "$STRIP" "$libs/libgrabmux_python.so"
  build_packages "$prefix"
  python3.14 "$here/pack-python.py" "$prefix/lib/python3.14" "$site" "$assets/python-$abi.zip"
  cp "$prefix/lib/python3.14/LICENSE.txt" "$licences/python.txt"
fi

# Newer phones refuse a file that is made only for memory pages of 4 KB.
check_pages() { # files
  for file in "$@"; do
    for size in $("$tools/llvm-readelf" -lW "$file" | awk '$1 == "LOAD" { print $NF }'); do
      ((size >= 16384)) || { echo "$file has memory pages of $size"; exit 1; }
    done
  done
}
check_pages "$libs"/*.so
unzip -qo "$assets/python-$abi.zip" 'lib/python3.14/*.so' -d "$build/check"
find "$build/check" -name '*.so' -print0 | while IFS= read -rd '' file; do check_pages "$file"; done
# Everything that a part needs has to come with the app or with Android.
find "$libs" "$build/check" -name '*.so' -exec "$tools/llvm-readelf" -dW {} + |
  sed -n 's/.*(NEEDED).*\[\(.*\)\]/\1/p' | sort -u | while read -r name; do
  [[ -f $libs/$name || $name =~ ^lib(c|m|dl|log|z|android|mediandk)\.so$ ]] ||
    { echo "$name is needed, but it is missing"; exit 1; }
done
ls -l "$libs" "$assets"
