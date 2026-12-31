# Licences

Grabmux is GPL-3.0-or-later. It starts these programs as separate programs:

| Program | Licence                                                  | Text in the app               |
| ------- | -------------------------------------------------------- | ----------------------------- |
| yt-dlp  | GPL-3.0-or-later for its Windows program as a whole      | `engines/licences/yt-dlp.txt` |
| Deno    | MIT                                                      | `engines/licences/deno.txt`   |
| FFmpeg  | LGPL-3.0-or-later. A GPL build is refused by the scripts | `engines/licences/ffmpeg.txt` |

Electron's and Chromium's notices are beside `Grabmux.exe`. Notices for the npm packages
are made during the build from the packages that are really in it
(`desktop/scripts/licences.ts`). The build stops when a package has no licence text.

The ten files in `shared/sounds/` were made for Grabmux. They are the pairs Two lines, one note, Grab-mux, The catch,
The play button and In the pocket. They consist of recordings that are free under CC0 1.0, which asks for no credit:

| What was recorded                                                    | By                                               | From                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| Piano, harp, vibraphone, marimba, kalimba, hand chimes, a wine glass | Versilian Studios                                | [VCSL](https://github.com/sgossner/VCSL)                          |
| Plucked violins and violas                                           | Sam Gossner and Simon Dalzell, Versilian Studios | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) |
| The echo of the Nordea hall in Estonia                               | johnnyguitar01                                   | [Freesound](https://freesound.org/s/423803)                       |

The notification sounds of the phone or of Windows are played from there. None of them is in Grabmux.

### The libraries inside the FFmpeg for Windows

This FFmpeg contains the libraries below (GM-527). Their texts, and the patent texts that some of them bring along, stand
below FFmpeg's own licence in `engines/licences/ffmpeg.txt`, which About opens. The list is
`desktop/licences/ffmpeg-libraries.json`, and the texts are in `desktop/licences/ffmpeg-libraries.txt`.

`npm run engines` asks the FFmpeg that is really used for its build settings. It stops when a library in them has no text,
and when the texts were collected for another build.

`npm run ffmpeg-licences` collects the texts again, from the source code that the build scripts of FFmpeg name for each
library. rav1e and librsvg are written in Rust. The packages in their `Cargo.lock` are in the same file, and some of them only
helped to build.

| Library              | Licence                                         |
| -------------------- | ----------------------------------------------- |
| MinGW-w64 runtime    | ZPL-2.1 and others                              |
| winpthreads          | MIT and BSD-3-Clause                            |
| mingw-std-threads    | BSD-2-Clause                                    |
| libiconv             | LGPL-2.1-or-later                               |
| zlib                 | Zlib                                            |
| FriBidi              | LGPL-2.1-or-later                               |
| GMP                  | LGPL-3.0-or-later                               |
| Ogg                  | BSD-3-Clause                                    |
| libpng               | libpng-2.0                                      |
| libxml2              | MIT                                             |
| OpenSSL              | Apache-2.0                                      |
| liblzma (XZ Utils)   | 0BSD                                            |
| Brotli               | MIT                                             |
| FreeType             | FTL                                             |
| Fontconfig           | MIT                                             |
| HarfBuzz             | MIT-Modern-Variant and MIT                      |
| Little CMS           | MIT                                             |
| libffi               | MIT                                             |
| libsamplerate        | BSD-2-Clause                                    |
| libudfread           | LGPL-2.1-or-later                               |
| libunibreak          | Zlib                                            |
| Vorbis               | BSD-3-Clause                                    |
| OpenCL headers       | Apache-2.0                                      |
| OpenCL ICD loader    | Apache-2.0                                      |
| PCRE2                | BSD-3-Clause                                    |
| Pixman               | MIT                                             |
| VMAF                 | BSD-2-Clause-Patent                             |
| xxHash               | BSD-2-Clause                                    |
| Zstandard            | BSD-3-Clause                                    |
| Vulkan headers       | Apache-2.0 or MIT                               |
| Vulkan shim loader   | MIT                                             |
| Shaderc              | Apache-2.0                                      |
| glslang              | BSD-3-Clause and others                         |
| SPIRV-Tools          | Apache-2.0                                      |
| SPIRV-Cross          | Apache-2.0                                      |
| SPIRV-Headers        | MIT                                             |
| AMF headers          | MIT                                             |
| libaom               | BSD-2-Clause                                    |
| Chromaprint          | LGPL-2.1-or-later and MIT                       |
| dav1d                | BSD-2-Clause                                    |
| NVIDIA codec headers | MIT                                             |
| Game_Music_Emu       | LGPL-2.1-or-later                               |
| Kvazaar              | BSD-3-Clause                                    |
| LCEVCdec             | BSD-3-Clause-Clear                              |
| aribb24              | LGPL-3.0-or-later                               |
| libaribcaption       | MIT                                             |
| libass               | ISC                                             |
| libbluray            | LGPL-2.1-or-later                               |
| libpsl               | MIT                                             |
| Public Suffix List   | MPL-2.0                                         |
| nghttp2              | MIT                                             |
| nghttp3              | MIT                                             |
| sfparse              | MIT                                             |
| ngtcp2               | MIT                                             |
| curl                 | curl                                            |
| libjxl               | BSD-3-Clause                                    |
| Highway              | Apache-2.0 or BSD-3-Clause                      |
| LAME                 | LGPL-2.0-or-later                               |
| Opus                 | BSD-3-Clause                                    |
| libplacebo           | LGPL-2.1-or-later                               |
| fast_float           | MIT                                             |
| glad                 | (WTFPL or CC0-1.0) and Apache-2.0               |
| Mbed TLS             | Apache-2.0 or GPL-2.0-or-later                  |
| TF-PSA-Crypto        | Apache-2.0 or GPL-2.0-or-later                  |
| librist              | BSD-2-Clause                                    |
| GLib                 | LGPL-2.1-or-later                               |
| GVDB                 | LGPL-2.1-or-later                               |
| proxy-libintl        | LGPL-2.0-or-later                               |
| cairo                | LGPL-2.1 or MPL-1.1                             |
| Pango                | LGPL-2.0-or-later                               |
| librsvg              | LGPL-2.1-or-later                               |
| libssh               | LGPL-2.1-or-later with an exception for OpenSSL |
| Theora               | BSD-3-Clause                                    |
| libvpx               | BSD-3-Clause                                    |
| libwebp              | BSD-3-Clause                                    |
| ZeroMQ               | MPL-2.0                                         |
| LV2                  | ISC                                             |
| Serd                 | ISC                                             |
| Zix                  | ISC                                             |
| Sord                 | ISC                                             |
| Sratom               | ISC                                             |
| Lilv                 | ISC                                             |
| Intel VPL            | MIT                                             |
| OpenAL Soft          | LGPL-2.0-or-later                               |
| OpenAPV              | BSD-3-Clause                                    |
| OpenCORE AMR         | Apache-2.0                                      |
| OpenH264             | BSD-2-Clause                                    |
| OpenJPEG             | BSD-2-Clause                                    |
| libopenmpt           | BSD-3-Clause                                    |
| rav1e                | BSD-2-Clause                                    |
| SDL                  | Zlib                                            |
| Snappy               | BSD-3-Clause                                    |
| SoX Resampler        | LGPL-2.1-or-later                               |
| SRT                  | MPL-2.0                                         |
| SVT-AV1              | BSD-3-Clause-Clear and BSD-2-Clause             |
| TwoLAME              | LGPL-2.1-or-later                               |
| uavs3d               | BSD-3-Clause                                    |
| libva                | MIT                                             |
| VapourSynth headers  | LGPL-2.1-or-later                               |
| VVenC                | BSD-3-Clause-Clear                              |
| zimg                 | WTFPL                                           |
| graphengine          | WTFPL                                           |

glad writes the code with which libplacebo opens OpenGL, and that code is listed. TF-PSA-Crypto is inside Mbed TLS, GVDB inside
GLib, and proxy-libintl stands in for a library that GLib does not find in this build.

Not listed are the runtime of GCC, whose exception asks for no text in a finished program, and the standard library of Rust.
mldsa-native is not listed either. It lies in TF-PSA-Crypto, but `TF_PSA_CRYPTO_PQCP_MLDSA_ENABLED` is off there and the
build does not switch it on. Look at this again with a new Mbed TLS.

## The Android app

It starts these programs as separate programs. Their versions, addresses and checksums are in
`mobile/engines.json`, and `mobile/scripts/engine/build.sh` builds them.

| Program | Licence                                                              | Text in the app                              |
| ------- | -------------------------------------------------------------------- | -------------------------------------------- |
| yt-dlp  | Unlicense, with parts under ISC and MIT                              | `licences/yt-dlp.txt`                        |
| Python  | PSF-2.0                                                              | `licences/python.txt`                        |
| QuickJS | MIT                                                                  | `licences/quickjs.txt`                       |
| FFmpeg  | LGPL-2.1-or-later. The build stops if FFmpeg reports another licence | `licences/ffmpeg.txt`                        |
| LAME    | LGPL-2.0-or-later. It is a part of FFmpeg and writes MP3             | `licences/ffmpeg.txt`                        |
| Opus    | BSD-3-Clause. It is a part of FFmpeg and writes Opus                 | `licences/ffmpeg.txt`                        |
| libxml2 | MIT. It is a part of FFmpeg and reads the lists of DASH streams      | `licences/ffmpeg.txt`                        |
| OpenSSL | Apache-2.0. Python brings it, and FFmpeg uses the same one for https | `licences/ffmpeg.txt`, `licences/python.txt` |

Python for Android also gets packages that yt-dlp uses. Their texts are in `licences/python.txt`:

| Package          | Licence                                                           | For                                                |
| ---------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| curl_cffi        | MIT                                                               | Requests that look like those of a usual browser   |
| curl-impersonate | MIT, and parts under curl, Apache-2.0, ISC, BSD-3-Clause and Zlib | The library inside curl_cffi, built by its authors |
| cffi and libffi  | MIT-0 and MIT                                                     | curl_cffi needs them                               |
| pycryptodomex    | BSD-2-Clause and public domain. Without its elliptic curves       | Fast reading of encrypted streams                  |
| mutagen          | GPL-2.0-or-later                                                  | Covers in sound files                              |

The player for saved videos is `expo-video` (MIT, in `licences/packages.txt`). It uses Media3 of AndroidX
(Apache-2.0), which `mobile/scripts/licences/android.txt` names together with the other parts of AndroidX. On Windows the
player is the one of Chromium.

pycparser only helps to build cffi and is not in the app. `mobile/scripts/engine/certifi.py` takes the
place of the package certifi, so that all of them trust the authorities of the phone.

`mobile/scripts/release/release-files.mjs` puts the source code of everything in
`mobile/engines.json`, the build scripts and all licence texts beside the app of each release.

## With every release

`.github/workflows/release.yml` puts these files into the draft of the release:

1. The source code of yt-dlp and FFmpeg, FFmpeg's build scripts and its build settings
   (`npm run sources`).
2. The source code of mutagen (GPL-2.0-or-later), in `mutagen-<version>-source.tar.gz`. It is a package inside `yt-dlp.exe`
   that puts covers into sound files. `npm run sources` reads in the source code of the yt-dlp in `desktop/engines.json`
   which version its build installs, with the checksum, so it follows a new yt-dlp by itself.
3. The source code of every library inside that FFmpeg, in `ffmpeg-<version>-libraries-source.tar`. The list
   `ffmpeg-<version>-libraries.txt` names the licence, the address, the exact version and the file of each.
4. `SOURCES.txt`, which explains these files.
5. All licence texts, in `licences.zip`.

`npm run sources` reads in the build scripts what they fetched for each library, and fetches the same versions:

- the project itself, and a second one if the script names it, like gnulib for libiconv,
- the projects in its submodules or in its file `DEPS`, if the build fetched them. Shaderc, libplacebo, Mbed TLS, GLib, nghttp3,
  libjxl and zimg have some, and the list says in which folder each belongs,
- the archive that GLib names for proxy-libintl,
- the packages of Rust in the `Cargo.lock` of rav1e and librsvg, checked with the sums in there.

The build of rav1e runs `cargo update cc`. So it may have used a newer version of the package cc than the one in `Cargo.lock`,
and nothing says which. cc only helps to build and is not in this FFmpeg.

Nothing in a project is left out, except a folder that the build itself deletes first (`Thirdparty` in AMF). Two things that
the scripts fetch are not in this FFmpeg and not in the file: the submodules of OpenSSL, which are for its tests, and the
data for functions of Opus that are off. `LEFT_OUT` in `desktop/scripts/ffmpeg-steps.ts` names them, and so does the list. The
changes that the build makes to libaom and aribb24 are in the build scripts, in `patches/`.

It tries again when a server stumbles. It stops when

- one library cannot be fetched, or a library of the list has no source code,
- a build script that is on for this FFmpeg is not in the list of libraries,
- a build script fetches something in a way that nobody has looked at yet, or from an address of its own,
- it cannot read an entry in `DEPS` or `Cargo.lock`.

`npm run sources -- --plan` only looks whether all of it can be found. It takes about 20 seconds, needs almost no space and
leaves `desktop/dist/sources` alone. The weekly trial of new programs runs it for a new FFmpeg and a new yt-dlp. The file has about
740 MB, and GitHub takes up to 2 GB.

GitHub adds the source code of Grabmux itself for the same version. Keep all of it there for
as long as the installer can be downloaded.

## When FFmpeg changes in `desktop/engines.json`

Run `npm run ffmpeg-licences` in `desktop/` and commit the texts with it. If a library is new or gone, change
`desktop/licences/ffmpeg-libraries.json` and the table above first. A test compares the two.

Then run `npm run sources` once, before a release needs it. It wants about 2 GB of free space for a few minutes, and puts
its files into `desktop/dist/sources`.

If it stops at a build script, read what the script fetches. A library goes into that list. A step that fetches nothing new,
or a script that is not a part of this FFmpeg, goes into `desktop/scripts/ffmpeg-steps.ts`.

## When yt-dlp or Deno changes in `desktop/engines.json`

Change the address and checksum in its `licenceFile` too. `npm run engines` refuses a
text that does not match.

## Engine updates inside the app

These come straight from yt-dlp's and Deno's own releases, which publish their source
code there. This includes yt-dlp's preview versions. The licence texts shown in About are the ones that came with Grabmux.
