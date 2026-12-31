# Texts for each place

**On hold until Android 1.1.0 is published.** See [README.md](README.md) for the rules, the order and
what has to be true first. Only the owner posts.

Before you post a text:

- Check each sentence against the newest version. These are for Windows 1.6.0 and Android
  1.1.0 (2026-12-26).
- Change it so that it sounds like you. You will have to answer for it.
- Check the sentence about the AI assistant. It is there because people will see it in the public history of
  the code, and it is better if you say it first.

## Pictures

All are in [docs/design/new](../design/new). They show the real apps with sample data and videos by NASA. If a
site does not take `.webp`, open the picture in Paint and save it as PNG.

| Picture                       | What it shows                                                   |
| ----------------------------- | --------------------------------------------------------------- |
| `pc-light-video.webp`         | One video with its qualities and sizes, on a PC                 |
| `pc-dark-downloading.webp`    | A running download, what comes next and what was saved, on a PC |
| `pc-light-home.webp`          | The first page on a PC                                          |
| `phone-light-video.webp`      | One video with its qualities, on a phone                        |
| `phone-dark-downloading.webp` | A running download on a phone                                   |
| `phone-light-home.webp`       | The first page on a phone                                       |
| `desktop/build/icon.ico`      | The icon. `docs/design/logo.svg` is sharper                     |

---

## 1. AlternativeTo

Name: `Grabmux`

Website: `https://grabmux.app` (in its own field, never in the text)

Source code: `https://github.com/sharjeelfaiq/grabmux`

Platforms: Windows, Android. Licence: free, open source (GPL-3.0). Category: video downloader.

Short description:

> Free, open-source app for Windows 11 and Android that saves public videos you own or have permission to
> save.

Description:

> Grabmux saves public videos as files on your own device. You paste a link, see what was found, choose a quality
> and press Download. It works with YouTube, TikTok, Facebook, Instagram and 13 more sites, and the website says what
> works on each one.
>
> It takes the best quality on offer, a resolution you choose, an MP4 that plays in most players, or only the
> sound. Nothing is converted unless you choose something that needs it, like MP3, and each finished file is
> checked. It can save playlists and channels, only a part of a video, subtitles, and streams that are still
> running. It has a queue and continues downloads that were interrupted.
>
> There are no ads and no account. Grabmux sends nothing about how you use it unless you say yes. It uses
> yt-dlp and FFmpeg, and it can update yt-dlp by itself when you say so.
>
> What it does not do: private, paid or copy-protected videos. Some sites show many videos only to people who are
> signed in. The Windows installer is not signed, so Windows shows a warning. Sometimes the video site asks for proof that you
> are not a bot, and Grabmux cannot prevent that.

Pictures: `pc-light-video.webp`, `pc-dark-downloading.webp`, `phone-light-video.webp`.

Add it as an alternative only to apps that do the same thing. Do not press "like" from a second account.

## 2. Uptodown

Send the `.apk` file from the release on GitHub, with the same signature, from an account in your own name. Upload
each new version there as well, or the listing becomes old.

Short text:

> Save public videos you own or may save. Free and open source, without ads or an account.

Description:

> Grabmux saves public videos to your phone. Share a video's link to Grabmux or paste it, choose the
> quality, and find the file in your Downloads.
>
> - The best quality on offer, a resolution you choose, or only the sound
> - "Plays anywhere" makes a file that most phones can play
> - Goes on while you use other apps, and continues after a lost connection
> - Playlists and channels, only a part of a video, and streams that are still running
> - Subtitles, a queue and a list of what you saved, which stays on your phone
> - No ads and no account. Grabmux sends nothing about how you use it unless you say yes.
> - The source code is public (GPL-3.0)
>
> It works with public videos from YouTube, TikTok, Facebook, Instagram and 13 more sites, on Android 10 or newer. It
> does not save private, paid or copy-protected videos. It cannot prevent it if YouTube asks for proof that you are
> not a bot.
>
> Save only videos that you own or have permission to save. Grabmux is an independent project and is not made
> or approved by YouTube, Google or any other site.

Pictures: `phone-light-video.webp`, `phone-dark-downloading.webp`, `phone-light-home.webp`.

## 3. FileHorse

For the contact form:

> Hello,
>
> I am the developer of Grabmux and would like to suggest it for FileHorse.
>
> - Name and version: Grabmux [newest version]
> - Website: https://grabmux.app
> - Direct link: [the address of the `.exe` file on GitHub]
> - Licence: open source, GPL-3.0-or-later, free, without ads or bundled offers
> - System: Windows 11, 64-bit
>
> Grabmux saves public videos as files on the user's PC. The user pastes a link, chooses the quality and gets one
> file with picture and sound. It has a queue, playlists, subtitles and a list of saved videos. It works with
> YouTube, TikTok, Facebook, Instagram and 13 more sites and is meant for videos that people own or have permission
> to save.
>
> Please note: the installer is not signed, so Windows shows a SmartScreen warning. The checksum of each file is on
> the release page. If you can, please link to GitHub instead of keeping a copy, so that people always get the
> newest version.
>
> Thank you,
> [your name]

Attach: the icon, `pc-light-video.webp`, `pc-dark-downloading.webp`.

## 4. Product Hunt

Name: `Grabmux`

Tagline:

> Save public videos you own or may save, free and open source

Description:

> Paste a link, choose the quality, get one checked file. For Windows 11 and Android. No ads, no
> account. Grabmux sends nothing about how you use it unless you say yes. It works with
> public videos from YouTube, TikTok, Facebook, Instagram and 13 more sites.

First comment, as the maker:

> Hi, I am [your name], and I made Grabmux.
>
> I wanted a small app that saves a video in good quality and says plainly what it is doing. You see the
> qualities the video really has, and at the end the app checks that picture, sound and length are complete before
> it says "saved".
>
> It is free and the code is public. I built it with an AI assistant (Claude), and I decide what goes in and test
> it on my own devices. There is no server behind it, so I do not know who uses it or what they save.
>
> What it cannot do: private, paid or copy-protected videos. The Windows installer is not signed yet, so you will
> see a warning. Android has been tried on few real phones. On some connections YouTube asks for proof that you are
> not a bot, and I cannot change that. My own test results, good or bad, are on grabmux.app/reliability.
>
> Please use it only for videos you own or have permission to save.
>
> I would like to know where you got stuck. What was unclear the first time you opened it?

Pictures: `pc-light-video.webp`, `pc-dark-downloading.webp`, `phone-light-video.webp`, `phone-dark-downloading.webp`.

Do not ask for votes, here or anywhere else. "I put it on Product Hunt" is fine, "please vote" is not.

## 5. Hacker News

No ready text, because the rules there forbid text that was written or edited by AI. Write it yourself, from facts
like these. The title has to begin with "Show HN:", and plain words do best.

- What it is, in one sentence, and that you made it
- Why you wanted it
- One thing that was hard. For example: running Python, yt-dlp and FFmpeg inside an Android app, or knowing that a
  file is complete
- That an AI assistant wrote much of the code, and how you check it
- What it cannot do, and that it is for videos that people own or may save
- Links: https://grabmux.app and https://github.com/sharjeelfaiq/grabmux

Answer the comments yourself too. The same rule holds for them.
