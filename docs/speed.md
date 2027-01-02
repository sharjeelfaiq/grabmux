# Speed

Measured on 2026-12-22 with `npm run measure` (see `desktop/scripts/measure-speed.ts`).

The PC is a desktop: AMD Ryzen 5 3600, 16 GB of memory, Windows 11 Pro. The targets
are for a mid-range laptop. Its results are below.

| Target                                            | Result                    | Met                     |
| ------------------------------------------------- | ------------------------- | ----------------------- |
| Window usable within 3 seconds                    | 0.4 to 0.5 s in 10 starts | Yes, on this PC         |
| Details within 10 seconds on a 20 Mbps connection | 16.0 to 20.6 s            | No, on a slower line    |
| No freeze during a 4K download or merge           | Longest pause 27 ms       | Yes, with one exception |

On 2026-12-22 the owner approved a limit of 25 seconds for video details on slow
connections like this one. The target stays 10 seconds at 20 Mbps. No connection
that fast has been measured yet.

## Window

The first start of a freshly copied Grabmux took 1.1 to 1.5 s. One of 28 starts took
5.2 s, right after the script had copied 600 MB. It did not happen again when the
starts were measured before the copy, but the cause was not proven.

On 2026-12-23 a laptop (Core i5-10210U, 16 GB, Windows 11 Pro) was measured with the test
kits, 10 starts for each version:

| Version | Starts                                                | Within 3 s |
| ------- | ----------------------------------------------------- | ---------- |
| 1.0     | 5.6, 2.0, 1.8, 1.4, 1.4, 1.3, 1.4, 1.4, 1.7 and 2.1 s | 9 of 10    |
| 1.1     | 2.1, 1.9, 1.8, 1.7, 1.7, 1.8, 1.7, 1.9, 1.7 and 2.1 s | 10 of 10   |

The installer had probably opened Grabmux once before the 5.6 s start, so the exception
for the first start after installing does not cover it. Its cause is not known. In a second
run on the same day all 20 starts were within 3 s: 1.5 to 2.6 s for 1.0 and 1.5 to 1.9 s
for 1.1.

New copies of Grabmux and of an empty Electron app were compared on the desktop PC, three
of each. The first start took 0.9 to 1.4 s for Grabmux and 0.9 to 1.0 s for the empty app.
Most of a first start is therefore spent in Electron and Windows.

On 2026-12-29 the change to Google Sans was measured on the desktop PC (GM-521). The same program was started ten times
with each font, in turn, until the first page was drawn with its font:

| Font        | Middle of 10 starts | Slowest | Files of the app |
| ----------- | ------------------- | ------- | ---------------- |
| Before      | 0.54 s              | 1.01 s  | 4.1 MB           |
| Google Sans | 0.53 s              | 0.92 s  | 4.4 MB           |

## Hidden window

Measured on 2026-12-26 (GM-275) on the owner's PC, with the built app that is not packaged, nothing
to do, and all its processes together. Each value is from 15 seconds, twice:

| Window | Processor time  | Memory |
| ------ | --------------- | ------ |
| Open   | 0.18 and 0.07 s | 373 MB |
| Hidden | 0.03 and 0.08 s | 359 MB |

So the hidden app needs about half a percent of one processor core or less. With "Also tell me at
once" for copied links, which looks at the clipboard every second, it was not measured.

## Exact cuts

Measured on 2026-12-31 (GM-537) on a Linux computer with four cores, not on a PC or phone of a user: from 2.5 to 19 seconds
of a made-up video in 1080p with 30 pictures a second and a full picture every 5 seconds. "Before" converted everything.
On Windows another encoder makes H.264, so the times there are different.

| Video | Before          | Now           | The same part as a normal cut |
| ----- | --------------- | ------------- | ----------------------------- |
| AV1   | 10.2 s, 12.9 MB | 2.9 s, 5.3 MB | 3.7 MB                        |
| VP9   | 8.9 s, 12.8 MB  | 4.7 s, 4.8 MB | 4.5 MB                        |
| H.264 | 6.1 s, 11.9 MB  | 1.6 s, 6.5 MB | 7.0 MB                        |

## Video details

Three videos, read in the packaged app with a YouTube sign-in: 20.6 s, 17.0 s and
16.0 s, with 1.9 MB received for each. The script allows at most 20 Mbps, but the
connection itself was slower: single files from YouTube arrived at about 2 to 6 Mbps.

The steps of one read that took 14.9 s, without the app:

| Step                                                | Time  |
| --------------------------------------------------- | ----- |
| yt-dlp starts                                       | 1.3 s |
| Web page, settings and video data from YouTube      | 2.3 s |
| Two versions of YouTube's player script are fetched | 8.2 s |
| Deno solves YouTube's challenges, twice             | 2.5 s |
| yt-dlp finishes                                     | 0.6 s |

So the PC needs about 4 s, and the rest is waiting for the network. Asking YouTube for less could
hide the best quality, so Grabmux keeps yt-dlp's own choices.

The laptop took longer. Signed in, 4K downloads ran at 12.6 to
13.6 Mbps:

| Run                                | Details                                                         | Within 25 s |
| ---------------------------------- | --------------------------------------------------------------- | ----------- |
| 1.0                                | 16.3, 16.3, 19.4, 16.3 and 19.4 s                               | 5 of 5      |
| 1.1                                | 20.1, 34.4, 38.8, 21.6, 21.6, 21.5, 17.9, 16.3, 16.8 and 15.3 s | 8 of 10     |
| 1.1, mobile hotspot, not signed in | 54.3, 30.2 and 24.0 s                                           | 1 of 3      |

The speed of the hotspot was not measured, and it is not known why these reads were slower.

### Keeping YouTube's player

Since GM-227 the player script is fetched and prepared for the first video only. **What this saves
with real videos has not been measured yet.** It needs the owner's connection, see below.

What yt-dlp 2026.12.12 does for one video, from its source:

| Request                                       | Signed out          | Signed in          |
| --------------------------------------------- | ------------------- | ------------------ |
| Web page of the video                         | 1                   | 1                  |
| Page of YouTube's TV app, for the player name | 1                   | 1                  |
| Player script, about 2.5 MB before packing    | 1 (`tv`)            | 2 (`tcl` and `tv`) |
| Video data                                    | 2 (TV and visionOS) | 1 (TV)             |
| Deno, once for each player that has streams   | 1                   | 2                  |

- Both apps do the same. Since GM-220 the Android app kept the prepared player, but still fetched the script for every video. It now uses the same plugin.
- Comments and other extras are not fetched. YouTube's list of machine translations is part of the page of the
  video. A translation itself is fetched only if the user chose it, with a pause of two seconds between subtitles.
- With a sign-in, the TV app and the web page each need their own version of the script. The only
  official option that avoids the second one leaves out the streams of the web page. Some accounts
  get streams there that the TV app does not have, so Grabmux does not use it.
- yt-dlp's own cache does not help. By default it keeps only the order of the letters in a
  signature. It can also keep the prepared player, but has this switched off, and even then it fetches the
  script again for one number in it.

Ways that were compared:

| Way                                        | Result                                                                                                                                       |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| yt-dlp's cache alone (`--cache-dir`)       | Every player is still fetched for every video                                                                                                |
| Grabmux's own small plugin with that cache | **Chosen.** No script is fetched for the next video, and Deno has less to do. yt-dlp's own file stays as it is                               |
| One yt-dlp that keeps running              | `yt-dlp.exe` reads its whole list of links before it starts, so it cannot wait for the next. It would also save only the 1.3 s for its start |

Measured on 2026-12-25 on a Linux computer in a data centre, with yt-dlp 2026.12.12 for Linux, Deno
2.9.9 and a local server that answers like YouTube. Its player is made up and has 2.6 MB. The second
half gives the server the waiting times of the table above, so its totals only repeat them.

| Step, signed in | No waiting: before | Kept  | With the waiting times: before | Kept  |
| --------------- | ------------------ | ----- | ------------------------------ | ----- |
| yt-dlp starts   | 1.0 s              | 1.0 s | 1.0 s                          | 0.9 s |
| Pages and data  | 0.0 s              | 0.1 s | 2.3 s                          | 2.4 s |
| Player scripts  | 0.0 s              | 0.0 s | 8.3 s                          | 0.0 s |
| Deno, twice     | 1.7 s              | 0.5 s | 1.5 s                          | 0.5 s |
| yt-dlp finishes | 0.2 s              | 0.2 s | 0.1 s                          | 0.2 s |
| All             | 2.9 s              | 1.7 s | 13.3 s                         | 3.9 s |

For the read of 14.9 s this means about 5 s: the 8.2 s go away, and the 2.5 s of Deno become about
0.8 s. This is a calculation. The first video after an installation, after an update of yt-dlp and
after YouTube has changed its player takes as long as before.

To measure it on a PC with a home connection, run in `desktop/`:

```
npm run measure kept
```

It reads 20 videos of [reliability.md](reliability.md) with and without the kept player, with the
sign-in in `.dev/youtube-cookies.txt` if there is one. It waits 10 to 20 seconds between the reads,
so it takes about 20 minutes, and stops when YouTube asks for it. At the end it prints tables for this
page, and says whether each video had the same qualities both times. If a list differs, run it again
before you blame the kept player: YouTube does not always offer the same streams.

On a phone, record the screen and paste two links one after the other, right after installing. The
second reading should take half the time of the first or less. The log of a reading, which can be
copied after a failure, ends with its time, for example "Reading took 5.1 s with the kept player".

## Load several pieces at once

Since GM-201 up to 4 pieces are downloaded at once if a site sends a video in pieces. Measured on 2026-12-26 on the
desktop PC with the yt-dlp of the app (2026.12.12) and public videos. Each run was stopped after 12 to 20 seconds.

| Video                        | One piece        | Two pieces        | Four pieces        |
| ---------------------------- | ---------------- | ----------------- | ------------------ |
| Twitch, recording of 57 min  | 5.2 and 9.1 MB/s | 9.6 and 10.8 MB/s | 10.2 and 11.0 MB/s |
| Dailymotion, best resolution | 2.3 to 3.2 MB/s  | 6.6 MB/s          | 8.7 and 9.6 MB/s   |

- Dailymotion was about three times as fast. For Twitch the gain is less certain, because its two runs with one piece
  differ a lot.
- These are few and short runs on one connection. More than 4 pieces were not tried.
- Kick was not measured, because the clip could not be read that day.
- Streams that come as one file, as YouTube usually sends them, are not changed by this.
- The Android app was measured on GitHub's emulators, with a test server that lets every piece wait like a far
  site. 20 pieces took 4.5 seconds instead of 12.0 on Android 10, and 4.0 instead of 11.5 on Android 16. No real
  phone was measured yet.

## 4K download

The runs used a 2.9 GB file and three of 1.2 GB, sent from this PC as fast as it
could read them. Downloading, merging and checking took 19.0 s, and 8.1 to 8.6 s.

- In the 1.2 GB runs neither the page nor the backend paused for more than 27 ms,
  and opening another page took at most 84 ms.
- In the 2.9 GB run the page paused once for 550 ms while merging, and the backend
  for 190 ms while checking. Opening another page still took at most 91 ms.

## The start of a download

From the press on Download until its panel closes, measured on 2027-01-02 for GM-632 on a PC with the built app and a
stand-in for yt-dlp, 7 starts each:

| Version | Starts                            | Middle |
| ------- | --------------------------------- | ------ |
| Before  | 47, 57, 32, 30, 32, 38 and 33 ms  | 33 ms  |
| GM-632  | 41, 57, 58, 118, 35, 35 and 34 ms | 41 ms  |

- Other programs used the PC meanwhile, so the difference says nothing. Nothing waits for a movement.
- The word `Starting...` comes after 200 ms, so it is for slow drives and slow phones.
- The tests inside the Android app write `DEVICE-START` with the time of each start into their log. No real phone was measured.

## Motion during a download

Since GM-255 the lines of a download glide. Measured on 2026-12-26 in the window of the desktop app, during 12 seconds
in which the download went on by 1 % twice a second, on a computer without a graphics chip:

| Animations | Processor, all parts of the app |
| ---------- | ------------------------------- |
| On         | 12 % of one core                |
| Off        | 2.5 % of one core               |

- This is the worst case, because the processor had to draw everything itself. A graphics chip takes most of it.
- A step of less than 0.4 % is not animated, so a long video costs almost nothing.
- Nothing is animated while the window is hidden, and the download itself runs in other processes.

## A long playlist

Measured on 2026-12-29 on the desktop above, with a made-up playlist of 3,000 videos that is scrolled by 700 px in each
of 900 frames. The rows got the look of all other lists that day (GM-493).

| Rows   | Drawn at once | Half of the frames | Frames over 25 ms | Longest frame |
| ------ | ------------- | ------------------ | ----------------- | ------------- |
| Before | 12            | 16.7 ms            | 5 and 1 of 900    | 136 and 53 ms |
| After  | 19            | 16.7 ms            | 0 and 0 of 900    | 23 and 22 ms  |

Each was measured twice. An earlier run of the new rows, while other tests used the PC, had 7 late frames and one of
58 ms.

## Search in what is said

Measured on 2026-12-28 for GM-331 on the owner's PC, with made-up texts of 2,000 videos of 15 minutes each, which is 31 MB of
text:

| What                                   | Result                               |
| -------------------------------------- | ------------------------------------ |
| Size of `texts.db`                     | 55 MB, so about 28 KB for each video |
| A search, from one letter to two words | 3 to 71 ms, also the first one       |
| Adding a text, behind the download     | 11 ms on average, 660 ms at the most |

The words below the videos were measured on 2026-12-31 for GM-580 on the owner's PC, with made-up words below 2,000 videos, every
tenth with the most that is kept (10,000 letters) and the others with about 900 letters:

| What                            | Result                                     |
| ------------------------------- | ------------------------------------------ |
| Size in `texts.db`              | 13 MB, so about 7 KB for each video        |
| A search, from one to two words | 6 to 68 ms in two runs, also the first one |

- `desktop/tests/unit/text/descriptions.test.ts` checks that no search in them takes half a second. Nobody has measured them on a
  phone yet.
- The ticket allows half a second for a search. `desktop/tests/unit/text/kept-texts.test.ts` checks this with 2,000 videos, and
  `mobile/tests/device/texts.ts` does it on virtual phones.
- The app looks 150 ms after the last letter, so somebody who types fast causes one search.
- The slowest adding was on a hard disk, when SQLite tidied its file.
