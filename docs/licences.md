# Licences

Grabmux is GPL-3.0-or-later. It starts these programs as separate programs:

| Program | Licence                                                  | Text in the app               |
| ------- | -------------------------------------------------------- | ----------------------------- |
| yt-dlp  | GPL-3.0-or-later for its Windows program as a whole      | `engines/licences/yt-dlp.txt` |
| Deno    | MIT                                                      | `engines/licences/deno.txt`   |
| FFmpeg  | LGPL-3.0-or-later. A GPL build is refused by the scripts | `engines/ffmpeg/LICENSE.txt`  |

Electron's and Chromium's notices are beside `Grabmux.exe`. Notices for the npm packages
are made during the build from the packages that are really in it
(`scripts/licences.ts`). The build stops when a package has no licence text.

## With every release

1. Run `npm run sources`. It fills `dist/sources` with the source code of yt-dlp and
   FFmpeg, FFmpeg's build scripts and its build settings.
2. Publish everything in that folder beside the installer, for as long as the installer
   can be downloaded.
3. Publish the source code of Grabmux itself for the same version.

## When yt-dlp or Deno changes in `engines.json`

Change the address and checksum in its `licenceFile` too. `npm run engines` refuses a
text that does not match.

## Engine updates inside the app

These come straight from yt-dlp's and Deno's own releases, which publish their source
code there. The licence texts shown in About are the ones that came with Grabmux.
