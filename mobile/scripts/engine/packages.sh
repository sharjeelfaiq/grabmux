# Packages of Python that yt-dlp uses when they are there. build.sh reads this file. They get into
# the folder $site, and yt-dlp finds them there also after it was replaced by a newer one:
#   curl_cffi      requests that look like those of a normal browser
#   pycryptodomex  fast reading of encrypted streams
#   mutagen        covers in sound files
site=$build/site-packages

compile() { # target without .so, sources and options
  "$CC" -O2 -fPIC -shared -Wno-deprecated-declarations -fvisibility=hidden -Wl,--no-undefined "${link[@]}" "${@:2}" -o "$1.so"
  "$STRIP" --strip-unneeded "$1.so"
}

build_packages() { # folder of Python with include and lib
  local python=("-I$1/include/python3.14" "-L$1/lib" -lpython3.14)
  rm -rf "$site" && mkdir -p "$site"

  echo "--- mutagen"
  fetch mutagen "$sources/mutagen.whl"
  unzip -qo "$sources/mutagen.whl" 'mutagen/*' -d "$site"
  unzip -qop "$sources/mutagen.whl" '*/licenses/COPYING' > "$licences/mutagen.txt"

  echo "--- pycryptodomex"
  fetch pycryptodomex "$sources/pycryptodomex.tar.gz"
  unpack pycryptodomex
  local crypto=$build/pycryptodomex
  cp -r "$crypto/lib/Cryptodome" "$site/"
  rm -r "$site/Cryptodome/SelfTest"
  # Without elliptic curves, which yt-dlp does not use and which are half of the size.
  sed -n '/^ext_modules = \[/,/^\]/p' "$crypto/setup.py" |
    python3.14 -c 'import re, sys
for name, parts in re.findall(r"Extension\(\"Crypto\.([\w.]+)\",(.*?)py_limited_api", sys.stdin.read(), re.S):
    if not re.search("_ec_ws|_curve|_ed|_aesni|_clmul", name):
        print(name.replace(".", "/"), *re.findall(r"src/\w+\.c", parts))' > "$build/crypto-parts.txt"
  local name files
  while read -r name files; do
    # shellcheck disable=SC2086 # These are several files.
    (cd "$crypto" && compile "$site/Cryptodome/$name" $files -fvisibility=default -Isrc -Isrc/libtom \
      -DHAVE_STDINT_H -DHAVE_UINT128 -DHAVE_POSIX_MEMALIGN -DPYCRYPTO_LITTLE_ENDIAN -DLTC_NO_ASM -DSYS_BITS=64)
  done < "$build/crypto-parts.txt"
  cp "$crypto/LICENSE.rst" "$licences/pycryptodomex.txt"

  echo "--- libffi and cffi"
  fetch libffi "$sources/libffi.tar.gz"
  fetch cffi "$sources/cffi.tar.gz"
  unpack libffi
  unpack cffi
  (
    cd "$build/libffi"
    target=()
    [ "$abi" = host ] || target=("--host=$triple" "RANLIB=$tools/llvm-ranlib")
    CC=$CC AR=$AR CFLAGS='-O2 -fPIC' quiet ./configure "${target[@]}" --prefix="$parts" --libdir="$parts/lib" \
      --disable-shared --disable-docs --disable-multi-os-directory
    quiet make -j"$jobs" install
  )
  compile "$site/_cffi_backend" "$build/cffi/src/c/_cffi_backend.c" -fvisibility=default \
    -DFFI_BUILDING=1 -DUSE__THREAD -DHAVE_SYNC_SYNCHRONIZE "-I$parts/include" "$parts/lib/libffi.a" \
    "${python[@]}" -Wl,--exclude-libs,ALL
  cp "$build/libffi/LICENSE" "$licences/libffi.txt"
  cp "$build/cffi/LICENSE" "$licences/cffi.txt"

  echo "--- curl_cffi"
  fetch curl_cffi "$sources/curl_cffi.tar.gz"
  fetch curl-impersonate "$sources/curl-impersonate-$abi.tar.gz" "$abi"
  fetch cffi "$sources/cffi-build.whl" build
  fetch pycparser "$sources/pycparser.whl"
  unpack curl_cffi
  local curl=$build/curl-impersonate wrapper=$build/curl_cffi
  mkdir -p "$curl" "$build/tools"
  tar xzf "$sources/curl-impersonate-$abi.tar.gz" -C "$curl"
  unzip -qo "$sources/cffi-build.whl" -d "$build/tools"
  unzip -qo "$sources/pycparser.whl" -d "$build/tools"
  PYTHONPATH=$build/tools python3.14 "$here/wrapper-source.py" "$wrapper" "$wrapper/wrapper.c"
  cp -r "$wrapper/curl_cffi" "$site/"
  rm -r "$site/curl_cffi/cli" "$site/curl_cffi/__main__.py"
  # It reads its own version from there.
  install -D -m 644 "$wrapper/PKG-INFO" "$site/curl_cffi-$(version curl_cffi).dist-info/METADATA"
  # A part of the curl library is written in C++. Its runtime gets inside, so nothing else is needed.
  CC=$CC++ compile "$site/curl_cffi/_wrapper" -x c "$wrapper/wrapper.c" "$wrapper/ffi/shim.c" -x none \
    "-I$wrapper/include" "-I$wrapper/ffi" "-I$curl/include" "$curl/libcurl-impersonate.a" "${python[@]}" \
    -static-libstdc++ -Wl,--gc-sections -Wl,--exclude-libs,ALL
  cp "$wrapper/LICENSE" "$licences/curl_cffi.txt"
  # One text for each library that is inside.
  tail -n +1 "$curl"/LICENSE* | sed "s|^==> $curl/\(.*\) <==|\n==== \1 ====|" > "$licences/curl-impersonate.txt"

  cp "$here/certifi.py" "$site/"
  find "$site" \( -name '*.pyi' -o -name py.typed -o -name __pycache__ \) -prune -exec rm -r {} +
}
