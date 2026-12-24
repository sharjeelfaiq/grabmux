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

So the PC needs about 4 s, and the rest is waiting for the network. That suggests
that 10 s is possible on a real 20 Mbps connection, but it has not been measured.
yt-dlp has no option to keep the player scripts between runs, and asking YouTube for
less could hide the best quality, so Grabmux keeps yt-dlp's own choices.

The laptop took longer. Signed in, 4K downloads ran at 12.6 to
13.6 Mbps:

| Run                                | Details                                                         | Within 25 s |
| ---------------------------------- | --------------------------------------------------------------- | ----------- |
| 1.0                                | 16.3, 16.3, 19.4, 16.3 and 19.4 s                               | 5 of 5      |
| 1.1                                | 20.1, 34.4, 38.8, 21.6, 21.6, 21.5, 17.9, 16.3, 16.8 and 15.3 s | 8 of 10     |
| 1.1, mobile hotspot, not signed in | 54.3, 30.2 and 24.0 s                                           | 1 of 3      |

The speed of the hotspot was not measured, and it is not known why these reads were slower.

## 4K download

The runs used a 2.9 GB file and three of 1.2 GB, sent from this PC as fast as it
could read them. Downloading, merging and checking took 19.0 s, and 8.1 to 8.6 s.

- In the 1.2 GB runs neither the page nor the backend paused for more than 27 ms,
  and opening another page took at most 84 ms.
- In the 2.9 GB run the page paused once for 550 ms while merging, and the backend
  for 190 ms while checking. Opening another page still took at most 91 ms.
