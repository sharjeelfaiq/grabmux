Grabmux saves single public videos from YouTube, TikTok, Facebook and Instagram to your phone, at up to the best quality the site offers for that video. It is free, for Android 10 and newer on 64-bit phones and tablets.

**Download only videos you own or have permission to save.** YouTube's terms generally prohibit downloading without permission, the other sites have rules of their own, and copyright still applies. Grabmux is an independent project. It is not made, approved or sponsored by any of these sites or by Google.

## New in 1.0.0

The first version for Android:

- Saves videos and Shorts from YouTube, videos from TikTok, videos and Reels from Facebook, and Reels and videos in posts from Instagram. The page "Which sites work" in the app says what works on each site.
- Saves the best quality, a resolution you choose, an MP4 that plays in most players, or only the sound: in its original format, as M4A or as MP3. Only MP3 is converted, everything else stays as the site sends it.
- Writes the title, channel, date, link and chapters into the file, and the picture of the video as the cover of a sound file. You can turn each of these off.
- Goes on while you use other apps or the screen is off. A notification shows the progress. You can let downloads wait for Wi-Fi.
- Saves several videos one after another, and continues unfinished downloads. You can change the order, the quality and the format of waiting videos.
- Saves YouTube's subtitles beside the video or inside it.
- Appears in the share menu of other apps, so you can send a video's link to it. It also fills in a video link that you copied, which you can switch off.
- Can save a video at once with "Save now", without waiting for its details.
- Keeps a list of saved and failed videos on your phone. You can save a video again from there, copy its link or undo what you removed. There is no telemetry and no Grabmux account.

## Not tested yet

This version was tested on virtual phones with test videos. Real videos from YouTube, TikTok, Facebook and Instagram were saved on one real phone, with test versions that did not have the present design yet. **It has not been tested on other phones, or with many real videos on a phone.** The optional sign-ins, and Instagram's stories, which need one, have not been tried with a real account on a phone. Please say what works and what does not in the [feedback form](https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml).

## Install

1. On your phone, download the file `Grabmux` that ends in `.apk`, below under Assets.
2. Open it. Android asks whether your browser may install apps. Allow it, go back and choose "Install". You can take the permission away again afterwards.

Android or Google Play Protect may warn you, because the app does not come from the Play Store.

To check that your file is the one published here, compare its SHA-256 checksum with `SHA256SUMS.txt`.

## Limits

- YouTube may ask to confirm that you are not a bot. Grabmux cannot prevent this, and on some connections it stops every video. You can then choose to use a YouTube sign-in, which may not help. YouTube may ban an account that is used this way.
- TikTok, Facebook and Instagram show some public videos only to people who are signed in. Grabmux then offers an optional sign-in. The site may ban an account that is used this way too.
- Android 15 and newer let an app download for about 6 hours a day while it is not on the screen.
- Private, members-only, purchased and copy-protected videos, playlists, channels, profiles, live streams, photos and other sites are not supported.

## Licences

Grabmux is GPL-3.0-or-later. It comes with yt-dlp, Python, QuickJS, FFmpeg and smaller parts of other projects. `licences.zip` has all licence texts, and `SOURCES.txt` explains the source files below.
