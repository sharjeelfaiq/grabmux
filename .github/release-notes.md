Grabmux saves single public YouTube videos and Shorts to your PC, at up to the best quality YouTube offers for that video. It is free, for Windows 11 (64-bit), and it has not been tested on Windows 10.

**Download only videos you own or have permission to save.** YouTube's terms generally prohibit downloading without permission, and copyright still applies. Grabmux is an independent project. It is not made, approved or sponsored by YouTube or Google.

The website https://grabmux.app shows how Grabmux works, and https://grabmux.app/help explains each message that it can show.

## New in 1.5.0

- Paste up to 100 links at once, one on each line, and add them to the queue together. Links that cannot be used are listed with the reason.
- A failed video in the queue has a "Try again" button, which keeps your choices. The button is left out when the video itself is the reason, for example because it is private.
- Audio only can be saved as M4A, which more players can open. It is YouTube's own sound and is not converted.
- The taskbar shows the progress. Windows tells you when a download or the queue ends while another window is in front. You can turn these messages off in Settings.
- Your PC no longer goes to sleep by itself during a download. On battery, some laptops may still do so.
- Settings and error messages have a link to the feedback form. Grabmux sends nothing by itself.

## New in 1.4.1

- Grabmux has its own icon in the Start menu, on the taskbar and on the installer. Windows may show the old one for a while after the update.

## New in 1.4.0

- A new design with a light and a dark theme. Grabmux follows Windows, and you can choose one in Settings.
- The menu is on the left and shows a running download while you are on another page.
- The start page shows the videos you saved last.
- The queue and the history show a small picture of each video. The pictures stay on your PC. Videos saved with an earlier version show "No picture".
- Quality, format and subtitles are easier to find, and subtitles open only when you need them.

If you update from 1.3.0, that version cannot open your settings and history any more.

## Install

1. Download the file `Grabmux-Setup` that ends in `.exe`, below under Assets.
2. Open it. Grabmux installs for your Windows user only and needs no administrator.

**Windows will warn you.** This installer is not signed, so Windows does not know who made it. If you see "Windows protected your PC", choose "More info" and then "Run anyway". If Smart App Control is on, Windows may block the installer completely.

To check that your file is the one published here, open PowerShell in the download folder, run `Get-FileHash .\Grabmux-Setup-*.exe`, and compare the result with `SHA256SUMS.txt`.

## What it does

- Saves the best quality, a resolution you choose, an MP4 that plays in most players, or only the sound, in its original format or as M4A. Nothing is re-encoded.
- Saves the best quality or a chosen resolution as MP4, or as MKV if you prefer.
- Saves several videos one after another, and continues unfinished downloads after a restart.
- Saves subtitles beside the video or inside it.
- Keeps a list of saved videos on your PC. There is no telemetry and no Grabmux account.

## Limits

- YouTube may ask to confirm that you are not a bot. Grabmux cannot prevent this, and on some connections it stops every video. You can then choose to use a YouTube sign-in, which may not help. YouTube may ban an account that is used this way.
- Reading a video's details took between 8 and 54 seconds in our tests, depending on the connection.
- Private, members-only, purchased and copy-protected videos, playlists, channels, live streams and other sites are not supported.

## Licences

Grabmux is GPL-3.0-or-later. It comes with yt-dlp, Deno and FFmpeg. `licences.zip` has all licence texts, and `SOURCES.txt` explains the source files below.
