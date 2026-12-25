# Security and privacy check

Checked on 2026-12-22 for GM-038, by reading the code, running the tests and watching
the packaged app. Repeat it when a program, a request or a web address is added.

## Programs are started safely

- `src/main/process/run-program.ts` starts yt-dlp, FFmpeg and FFprobe directly, with
  `shell: false`. It accepts only a full path to an `.exe` file, and links are placed
  after `--`, so a link can never be read as an option.
- `src/main/engines/install.ts` runs Windows' own `tar.exe` on a checked zip file.
- yt-dlp ignores its settings files, plugins and shared cache on the PC. It starts Deno
  itself, without access to files or the network.
- `tests/unit/source-safety.test.ts` fails if any other file starts programs.

## Messages from the window are checked

- Every request has a strict Zod schema in `src/shared/api.ts`. A message with a wrong
  or extra field is refused before it reaches the backend.
- Only Grabmux's own page is answered, never a frame inside it.
- The page never sends a file path. It names a download or a log, and the backend
  opens it only if it made that file in this session.
- The page cannot name a web address either. It can ask for one of two browser extensions,
  and `src/main/session/extensions.ts` has their addresses. They open in the user's own
  browser (GM-061). It can also ask for the feedback form, whose fixed address in
  `src/shared/app-info.ts` never gets a video link, a log or anything else added (GM-071).
  The same holds for the website and its help, which it asks for by the words `home` and
  `help` (GM-088).
- What yt-dlp and GitHub return is checked with Zod too.

## Addresses from other programs can only name a video

- The installer registers `grabmux://` for this Windows user (GM-072). Any website can open
  such an address, although browsers normally ask the user first.
- `src/shared/video-link.ts` accepts only `grabmux://video/` with a valid video ID and makes a
  normal YouTube link from it. Anything else only brings the window to the front.
- Grabmux then reads the video's details, as after a paste, also with the optional sign-in.
  A download, the queue and the settings always need a click in the window.
- Windows passes the address on after `--`, so nothing in it can act as an option of
  `Grabmux.exe`.

## Electron settings

- The settings from GM-003 still hold: context isolation, sandbox, no Node.js in the
  page, no navigation, no new windows, no permissions and a strict content policy.
  Tests cover them.
- `Grabmux.exe` cannot be used as plain Node.js, ignores `NODE_OPTIONS` and refuses
  changed app code (`electronFuses` in `electron-builder.yml`).
- Its debugging options still work, because the packaged app test needs them. Using
  them takes someone who can already start programs as this Windows user.

## Updates are verified

- yt-dlp and Deno come only from their own GitHub releases, over HTTPS. The address is
  built by Grabmux, and the size and SHA-256 checksum must match the release.
- A new version is tested before it is used, and the previous one is kept. Every
  program is checked again when Grabmux starts.
- FFmpeg changes only with a new version of Grabmux.
- The checksum comes from GitHub as well, so it does not help if the yt-dlp or Deno
  account on GitHub is taken over.
- Grabmux finds its own new versions with electron-updater. It downloads and installs
  nothing until the user chooses to, and the SHA-512 checksum must match the release.
- The installer is not signed (GM-054). Until it is, the checksum has the same limit
  as above: it does not help if Grabmux's own GitHub account is taken over.

## Privacy

- There is no telemetry, no crash reporting and no Grabmux account or server.
- electron-updater makes a random number for each PC and normally sends it with every
  request. Grabmux sends the word `none` instead. A test checks this.
- Settings, the queue, the list of unfinished downloads, the history and logs stay in
  Grabmux's data folder. The user can clear the history, which deletes no video.
- When a video joins the queue or is saved, Grabmux fetches its small picture once and
  keeps it in the same database. It is deleted with the video's last entry in the queue
  and the history, or at the next start. Opening these lists contacts nobody.
- Logs leave out stream addresses,
  which contain the user's IP address, and the name of the home folder.
- The optional YouTube sign-in is newer than this ticket's "no account or cookies".
  The owner approved it on 2026-12-22, and its rules are in `AGENTS.md`. It is stored
  encrypted, never logged, and can be deleted. Cookies of other sites in the chosen file
  are left out before anything is saved. While yt-dlp reads a video there is a
  readable copy in Grabmux's data folder, which is deleted straight after.

## Network contacts

Measured in the packaged app while it read and downloaded one public video at the best
quality, with a YouTube sign-in. `github.com` was added later, for GM-042, and the small
pictures that Grabmux itself fetches for GM-064:

| Address             | Contacted by        | Why                     |
| ------------------- | ------------------- | ----------------------- |
| `www.youtube.com`   | yt-dlp              | Details and subtitles   |
| `*.googlevideo.com` | yt-dlp              | YouTube's media servers |
| `i.ytimg.com`       | The window, Grabmux | The video's picture     |
| `api.github.com`    | Grabmux, at startup | Newest yt-dlp and Deno  |
| `github.com`        | Grabmux, at startup | Newest Grabmux          |

- Installing any update also uses the server that `github.com` sends files from.
- YouTube's picture server names `csp.withgoogle.com` as a place for error reports.
  Chromium notes the address. In the runs that were checked it sent nothing there.
- Windows proxy detection may look up the name `wpad` on the local network.
- yt-dlp chooses its own YouTube addresses, so a new version can use others.
  `tests/unit/source-safety.test.ts` checks only the addresses in Grabmux's own code.

## Dependency warnings

`npm audit` reports nothing for the packages that are part of the app
(`npm audit --omit=dev`). The rest are inside electron-builder, which only runs when
Grabmux is built, on files from this repository and electron-builder's own tools:

| Package     | Why it stays                                                             |
| ----------- | ------------------------------------------------------------------------ |
| `tar`       | The fix is a new major version that electron-builder does not accept yet |
| `plist`     | Same. It is used only for macOS builds, which Grabmux does not make      |
| `minimatch` | Same. It only reads the file patterns in `electron-builder.yml`          |

`semver` had a warning too, also inside electron-updater, and was fixed with overrides in
`package.json`. Check
again when electron-builder 27 is released.

## Found and fixed

- The spelling checker was on. Chromium can fetch its dictionaries from Google, so it
  is now off.
- yt-dlp shared a cache folder with other copies of yt-dlp on the PC. Grabmux no longer
  reads or writes it.
- `Grabmux.exe` could be run as plain Node.js. That is now blocked.
