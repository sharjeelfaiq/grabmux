# Grabmux

Grabmux is a free desktop app for Windows 10 and 11 (64-bit). You paste the link
of one public YouTube video or Short, choose a quality, and it saves the file to
your PC at up to the best quality YouTube offers for that video.

It runs on your computer. There is no Grabmux server and no account.

Grabmux is in development. No version has been released yet, and parts of this
description are still being built.

## Only download what you may download

You may use Grabmux only for videos you own or have permission to save. YouTube's
terms generally prohibit downloading without permission. You are responsible for
having that permission.

Grabmux is an independent project. It is not made, approved or sponsored by
YouTube or Google.

## What it leaves out

- Private, members-only and purchased videos
- DRM-protected videos (Grabmux does not try to get around the protection)
- Playlists, channels and live streams
- Sites other than YouTube
- Signing in, or using your browser's cookies
- Re-encoding, trimming and editing
- Telemetry
- macOS, Linux, mobile and web versions

YouTube may sometimes ask to confirm that you are not a bot. Grabmux cannot
prevent this.

## Run it for development

You need 64-bit Windows 10 or 11, Git, and Node.js 22.18 or newer.

```
git clone https://github.com/sharjeelfaiq/grabmux.git
cd grabmux
npm install
npm run engines
npm run dev
```

`npm run engines` downloads yt-dlp, Deno and FFmpeg into `vendor/`. It takes the
versions, checksums and source links from [engines.json](engines.json).

To run one real download without the window, use a video you own or may download:

```
npm run try -- "<link>" <best, compatible, audio or a resolution> "<folder>"
```

Contributors and AI agents should read [AGENTS.md](AGENTS.md) first.

## Licence

Copyright (C) 2026 Sharjeel Faiq

Grabmux is free software under the GNU General Public License, version 3 or (at
your option) any later version. It comes with no warranty. The full text is in
[LICENSE](LICENSE).
