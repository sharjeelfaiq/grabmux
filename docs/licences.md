# Licences

Grabmux is GPL-3.0-or-later. It starts these programs as separate programs:

| Program | Licence                                                  | Text in the app               |
| ------- | -------------------------------------------------------- | ----------------------------- |
| yt-dlp  | GPL-3.0-or-later for its Windows program as a whole      | `engines/licences/yt-dlp.txt` |
| Deno    | MIT                                                      | `engines/licences/deno.txt`   |
| FFmpeg  | LGPL-3.0-or-later. A GPL build is refused by the scripts | `engines/ffmpeg/LICENSE.txt`  |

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
2. All licence texts, in `licences.zip`.

GitHub adds the source code of Grabmux itself for the same version. Keep all of it there for
as long as the installer can be downloaded.

## When yt-dlp or Deno changes in `desktop/engines.json`

Change the address and checksum in its `licenceFile` too. `npm run engines` refuses a
text that does not match.

## Engine updates inside the app

These come straight from yt-dlp's and Deno's own releases, which publish their source
code there. This includes yt-dlp's preview versions. The licence texts shown in About are the ones that came with Grabmux.
