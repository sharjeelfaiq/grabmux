# Speed

Measured on 2026-12-22 with `npm run measure` (see `scripts/measure-speed.ts`).

The PC is a desktop: AMD Ryzen 5 3600, 16 GB of memory, Windows 11 Pro. The targets
are for a mid-range laptop, which has not been measured yet.

| Target                                            | Result                    | Met                     |
| ------------------------------------------------- | ------------------------- | ----------------------- |
| Window usable within 3 seconds                    | 0.4 to 0.5 s in 10 starts | Yes, on this PC         |
| Details within 10 seconds on a 20 Mbps connection | 16.0 to 20.6 s            | No, on a slower line    |
| No freeze during a 4K download or merge           | Longest pause 27 ms       | Yes, with one exception |

On 2026-12-22 the owner approved a limit of 25 seconds for video details on slow
connections like this one. The target stays 10 seconds at 20 Mbps. That and a
mid-range laptop are to be measured in GM-044.

## Window

The first start of a freshly copied Grabmux took 1.1 to 1.5 s. One of 28 starts took
5.2 s, right after the script had copied 600 MB. It did not happen again when the
starts were measured before the copy, but the cause was not proven.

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

## 4K download

The runs used a 2.9 GB file and three of 1.2 GB, sent from this PC as fast as it
could read them. Downloading, merging and checking took 19.0 s, and 8.1 to 8.6 s.

- In the 1.2 GB runs neither the page nor the backend paused for more than 27 ms,
  and opening another page took at most 84 ms.
- In the 2.9 GB run the page paused once for 550 ms while merging, and the backend
  for 190 ms while checking. Opening another page still took at most 91 ms.
