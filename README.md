# Grabmux

Grabmux is a free, open-source app for Windows 11 and Android that saves public videos you own or have permission to save.
You paste a link and choose a quality, and it saves the file at up to the best quality that the site
offers for that video. It needs 64-bit Windows 11, or a phone with Android 10 or newer.

On Windows it works with YouTube, TikTok, Facebook, Instagram and 13 more sites. On a phone it knows
the first four for now. The page [Which sites work](https://grabmux.app/sites) says what it can save
from each one. What follows is about the app for Windows.

It runs on your computer. There is no Grabmux server and no account.
Grabmux sends nothing about how you use it unless you say yes.

**[Download Grabmux for Windows 11 or Android](https://grabmux.app/download)**

![Number of downloads from GitHub, shown from 1,000 on](https://raw.githubusercontent.com/sharjeelfaiq/grabmux/downloads/total.svg)

The website, https://grabmux.app, also has [help](https://grabmux.app/help) for each message that
the app can show.

| Choose the quality                                                                                            | Watch the download                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Grabmux in the light theme, with the qualities and sizes of one video](docs/design/new/pc-light-video.webp) | ![A running download in the dark theme, with the videos that come next](docs/design/new/pc-dark-downloading.webp) |

The pictures show the app with sample data and a video by NASA. Grabmux follows the light or
dark setting of Windows.

## Install it

1. Open the [download page](https://grabmux.app/download) and choose the button. All versions are
   also on [GitHub](https://github.com/sharjeelfaiq/grabmux/releases).
2. Open the file. The installer is not signed, so Windows warns about it. The download page
   explains the warning and how to check the file.
3. Open Grabmux from the Start menu and paste a link.

It has not been tested on Windows 10.

## Tell us how it went

Report a problem in [our form](https://tally.so/r/xVZbZd). It needs no account, and only the maker of
Grabmux reads your answers.

You can also [fill in the feedback form on GitHub](https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml)
to report a problem, suggest a change or say what worked. You need a free GitHub account, and
your answers are public.

## What it does

- Saves the best quality, a resolution you choose, an MP4 that plays in most players, or only the
  sound. It converts only when you choose something that needs it, like MP3, and says so.
- Saves playlists and channels. You choose the videos, and can later get only the new ones.
- Searches YouTube when you type words in place of a link.
- Records running live streams of YouTube, Twitch, Kick, TikTok and Facebook.
- Saves only a part of a video, or one file for each chapter.
- Checks every finished file for picture, sound and length.
- Saves several videos one after another from a queue. You can paste up to 100 links at once,
  one on each line.
- Opens from other programs with a link such as `grabmux://video/<video ID>`. It shows that
  video and downloads nothing until you choose to.
- Continues an unfinished download after a lost connection, a restart or a crash.
- Keeps the PC from going to sleep by itself while it downloads. The screen can still turn off.
- Shows the progress on the taskbar and tells you when a download or the queue ends.
- Saves subtitles beside the video or inside it, and writes the title, channel, date and chapters into
  the file.
- Can wait for a time you choose, limit its speed or use a proxy.
- Lists the videos you saved. The list stays on your PC.
- Finds updates for yt-dlp, Deno and itself, and installs them when you say so. Settings also
  offers yt-dlp's preview versions, which have repairs earlier.

## Does it work?

We test Grabmux with a list of 50 real videos and publish what comes out, good or bad:
[test results](https://grabmux.app/reliability). Your connection and your videos can give another
result.

## Only download what you may download

You may use Grabmux only for videos you own or have permission to save. YouTube's
terms generally prohibit downloading without permission, and other sites have rules of their own. You are responsible for
having that permission.

Grabmux is an independent project. It is not made, approved or sponsored by
YouTube, Google or any other site.

## What it leaves out

- Private, members-only and purchased videos
- Copy-protected (DRM) videos. If only some qualities of a video are protected,
  Grabmux offers the others. It does not try to get around the protection.
- Photos
- Editing videos
- macOS, Linux, iPhone and web versions.

YouTube may ask to confirm that you are not a bot. Grabmux cannot prevent this. It
depends on YouTube, and on some connections it can happen with every video. Waiting or
turning off a VPN may help. Grabmux can keep the video and remind you later. If nothing helps, you can
try the optional sign-in below.

## Optional sign-ins

Grabmux works without an account. If YouTube's bot check stops a video, you can
choose to use a sign-in. It may not get past the check. Some other sites, like Instagram, show many
videos only to people who are signed in, and then Grabmux offers the same for them.

- The site may ban an account that is used this way. Use a spare one.
- Google does not allow signing in inside apps like this, so you export the
  cookies of the site from your browser to a file and choose that file. Grabmux shows
  each step when you need it.
- Grabmux keeps an encrypted copy on your PC and sends it only to that site. yt-dlp
  needs a readable copy while it reads a video, which is deleted straight after.
- You can delete the sign-in in Settings. It does not open private, members-only
  or purchased videos.

## Run it for development

You need Git and Node.js 22.18 or newer, and 64-bit Windows 11 for the desktop app.

```
git clone https://github.com/sharjeelfaiq/grabmux.git
cd grabmux
npm run setup -- desktop
npm run desktop
```

The first start also downloads yt-dlp, Deno and FFmpeg into `desktop/vendor/`. The versions, checksums and
source links are in [desktop/engines.json](desktop/engines.json).

| Command           | What it does                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run setup`   | Installs everything. `npm run setup -- website` installs only that folder                                  |
| `npm run desktop` | Starts the Windows app                                                                                     |
| `npm run mobile`  | Shows the screens of the phone app in a browser, with sample data. Needs `npm run setup -- desktop mobile` |
| `npm run website` | Starts the website                                                                                         |
| `npm run check`   | Checks what you changed: types, style and unit tests. `npm run check -- all` checks everything             |

Every other command runs in the folder of its part, which [AGENTS.md](AGENTS.md) explains. Those below run in `desktop/`.

To build the installer, run `npm run installer`. It is written to `desktop/dist/` and is not
signed, so Windows warns about it.

To run one real download without the window, use a video you own or may download:

```
npm run try -- "<link>" <best, compatible, audio or a resolution> "<folder>"
```

### The Android app

It is in `mobile/`. Its programs are built from source with `mobile/scripts/engine/build.sh`, which needs
Linux and the Android NDK, so GitHub does this for every change. Some of its tests use the real yt-dlp and
FFmpeg. They run only on Linux, after `scripts/engine/build.sh host` in `mobile/`.

Contributors and AI agents should read [AGENTS.md](AGENTS.md) first. What Grabmux has to
do is in [docs/requirements.md](docs/requirements.md). How to update it and make a release is
in [docs/maintenance.md](docs/maintenance.md). The website is explained in
[docs/website.md](docs/website.md), and which file does what is in [docs/code.md](docs/code.md).

## Security

[SECURITY.md](SECURITY.md) says how to report a security problem privately.

## Licence

Copyright (C) 2026 Sharjeel Faiq

Grabmux is free software under the GNU General Public License, version 3 or (at
your option) any later version. It comes with no warranty. The full text is in
[LICENSE](LICENSE).
