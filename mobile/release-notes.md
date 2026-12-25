Grabmux saves single public YouTube videos and Shorts to your phone, at up to the best quality YouTube offers for that video. It is free, for Android 10 and newer on 64-bit phones and tablets.

**Download only videos you own or have permission to save.** YouTube's terms generally prohibit downloading without permission, and copyright still applies. Grabmux is an independent project. It is not made, approved or sponsored by YouTube or Google.

## New in 1.0.0

The first version for Android. It does what the Windows app does:

- Saves the best quality, a resolution you choose, an MP4 that plays in most players, or only the sound, in its original format or as M4A. Nothing is re-encoded.
- Goes on while you use other apps or the screen is off. A notification shows the progress.
- Saves several videos one after another, and continues unfinished downloads.
- Saves subtitles beside the video or inside it.
- Appears in the share menu of other apps, so you can send a video's link to it. It also fills in a video link that you copied, which you can switch off.
- Can save a video at once with "Save now", without waiting for its details.
- Keeps a list of saved videos on your phone. There is no telemetry and no Grabmux account.

## Not tested yet

This version was tested on virtual phones with test videos, and a real video was saved on one real phone. **It has not been tested on other phones, or with many real videos on a phone.** Please say what works and what does not in the [feedback form](https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml).

## Install

1. On your phone, download the file `Grabmux` that ends in `.apk`, below under Assets.
2. Open it. Android asks whether your browser may install apps. Allow it, go back and choose "Install". You can take the permission away again afterwards.

Android or Google Play Protect may warn you, because the app does not come from the Play Store.

To check that your file is the one published here, compare its SHA-256 checksum with `SHA256SUMS.txt`.

## Limits

- YouTube may ask to confirm that you are not a bot. Grabmux cannot prevent this, and on some connections it stops every video. You can then choose to use a YouTube sign-in, which may not help. YouTube may ban an account that is used this way.
- Android 15 and newer let an app download for about 6 hours a day while it is not on the screen.
- Private, members-only, purchased and copy-protected videos, playlists, channels, live streams and other sites are not supported.

## Licences

Grabmux is GPL-3.0-or-later. It comes with yt-dlp, Python, QuickJS and FFmpeg. `licences.zip` has all licence texts, and `SOURCES.txt` explains the source files below.
