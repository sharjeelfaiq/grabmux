Grabmux saves public videos from YouTube, TikTok, Facebook, Instagram and other sites to your PC, at up to the best quality the site offers for that video. It is free, for Windows 11 (64-bit), and it has not been tested on Windows 10.

**Download only videos you own or have permission to save.** YouTube's terms generally prohibit downloading without permission, the other sites have rules of their own, and copyright still applies. Grabmux is an independent project. It is not made, approved or sponsored by any of these sites or by Google.

The website https://grabmux.app shows how Grabmux works, and https://grabmux.app/help explains each message that it can show.

## New in 1.6.0

**More sites and links**

- Grabmux now also saves public videos from TikTok, Facebook, Instagram, X, Reddit, Vimeo, Dailymotion, Twitch, Kick, Pinterest, Snapchat, LinkedIn and Bluesky, and tracks from SoundCloud, Bandcamp and Mixcloud. The page "Which sites work" in Settings says what works on each site and when we tried it. Reddit refused our connection, so we could not try it with real videos.
- You can try links of sites that nobody tested, after a notice.
- Open playlists and channels, choose their videos by date, length or words, and save them together. Grabmux marks what you saved before. You can keep a list and later get only its new videos.
- Type words into the link field to search YouTube.
- Record running live streams, or let Grabmux wait for a planned one on YouTube.

**More choices**

- Save the sound as MP3 and in other formats. Grabmux converts only when you choose something that needs it, and says so.
- Save only a part of a video, one file for each chapter, or leave out sponsor parts of YouTube videos.
- Choose the language of the sound, a largest file size, and more subtitle languages. Save the preview picture, the description or the details beside the video.
- Title, channel, date, link and chapters are written into the file. You can turn that off.
- Presets keep your usual choices. File names and folders can follow a pattern.

**Speed and control**

- A speed limit, several pieces of a file at once, a proxy, and IPv4 only.
- Start the queue at a time you choose, and change what waits in it.
- Saved photos open in Grabmux, between your videos.
- Search and tidy the history. Export your settings and history, and take them to another PC or phone.
- "Save now" saves a video without waiting for its details.

**A calmer way through YouTube's bot check**

- If YouTube asks for proof that you are not a bot, Grabmux keeps the video and reminds you some hours later. It asks YouTube nothing before you want it. Grabmux still cannot prevent this check.

**Also new**

- A new design, the same as on Android, with a light and a dark theme.
- Report a problem in a form that needs no account. Grabmux adds nothing to it by itself.

If you go back to an earlier version after this update, it cannot open your settings and history any more.

## Not tested yet

We tried each site except Reddit with a few real public videos on one PC. These have not been tried in real use: the new optional sign-ins with a real account, videos with an age limit, and a planned live stream from its start to its end. Please say what works and what does not in [our form](https://tally.so/r/xVZbZd).

## New in 1.5.0

- Paste up to 100 links at once, one on each line, and add them to the queue together. Links that cannot be used are listed with the reason.
- A failed video in the queue has a "Try again" button, which keeps your choices. The button is left out when the video itself is the reason, for example because it is private.
- Audio only can be saved as M4A, which more players can open. It is YouTube's own sound and is not converted.
- The taskbar shows the progress. Windows tells you when a download or the queue ends while another window is in front. You can turn these messages off in Settings.
- Your PC no longer goes to sleep by itself during a download. On battery, some laptops may still do so.
- Settings and error messages have a link to the feedback form. Grabmux sends nothing by itself.

## Install

1. Download the file `Grabmux-Setup` that ends in `.exe`, below under Assets.
2. Open it. Grabmux installs for your Windows user only and needs no administrator.

**Windows will warn you.** This installer is not signed, so Windows does not know who made it. If you see "Windows protected your PC", choose "More info" and then "Run anyway". If Smart App Control is on, Windows may block the installer completely.

To check that your file is the one published here, open PowerShell in the download folder, run `Get-FileHash .\Grabmux-Setup-*.exe`, and compare the result with `SHA256SUMS.txt`.

## Limits

- YouTube may ask to confirm that you are not a bot. Grabmux cannot prevent this, and on some connections it stops every video. Other sites are not affected. You can keep the video for later, or choose to use a YouTube sign-in, which may not help. YouTube may ban an account that is used this way.
- Facebook, Instagram and some other sites show many public videos only to people who are signed in. Grabmux then offers an optional sign-in. The site may ban an account that is used this way too.
- Reading a video's details took between 8 and 54 seconds in our tests, depending on the connection.
- Private, members-only, purchased and copy-protected videos and photos are not supported.

## Licences

Grabmux is GPL-3.0-or-later. It comes with yt-dlp, Deno and FFmpeg. `licences.zip` has all licence texts, and `SOURCES.txt` explains the source files below.
