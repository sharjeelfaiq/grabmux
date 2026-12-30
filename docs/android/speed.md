# Speed, size and battery of the Android app

Measured on 2026-12-24 for GM-127 on the virtual phones of GitHub, with test clips. A virtual phone
is not a real one, so these numbers only show that nothing is badly wrong.

| What                              | Android 16, virtual | Android 10, virtual |
| --------------------------------- | ------------------- | ------------------- |
| First picture after opening       | 0.7 to 1.0 s        | 1.0 to 1.1 s        |
| Memory after opening              | 62 MB               | 78 MB               |
| yt-dlp, FFmpeg and QuickJS tested | 3.6 s               | 3.0 s               |

- **Size:** the file to download has 34 MB, see below. The Windows installer has 227 MB. Only
  64-bit phones are supported, so each program is in it once.
- **Battery:** not measured. The app does nothing in the background unless a video is being saved, and
  then one service holds the processor awake. It ends with the last video. Tests check that it ends.

## What the parts of the engine add to the size

Measured on 2026-12-25 with the test app for phones that GitHub builds.

| Test app                                                                       | Bytes      |
| ------------------------------------------------------------------------------ | ---------- |
| Before                                                                         | 34,663,322 |
| With sound formats and pictures in FFmpeg (GM-175)                             | 35,247,550 |
| Also with the internet in FFmpeg (GM-222) and the packages for yt-dlp (GM-138) | 35,932,464 |

- On the phone the packages for Python take about 10 MB more, because they have to be real files.
- FFmpeg uses the OpenSSL that Python brings, so https needs no second copy.
- OpenSSL and SQLite were in the app twice, under two names. Leaving out the second copies, which
  are 6.7 MB before they are packed, made room for most of the new parts.

## The panel for a shared link

Measured on 2026-12-29 for GM-332 on the virtual phones of GitHub, from the press in the other app. Android itself notes
both times.

| What is there                        | Android 16, virtual | Android 10, virtual |
| ------------------------------------ | ------------------- | ------------------- |
| The empty panel, Grabmux was open    | 0.2 to 0.9 s        | 0.1 to 0.6 s        |
| The empty panel, Grabmux was closed  | 1.3 s               | 1.5 s               |
| Everything in it, Grabmux was open   | 2.2 s               | 0.9 s               |
| Everything in it, Grabmux was closed | 3.9 s               | 2.7 s               |

- The goal of the ticket is 1 second on a usual phone and 2 on a slow one. When Grabmux was closed, the empty panel is there
  in that time on these virtual phones, which have no graphics chip, but what is in it is not. No real phone has been
  measured yet.
- Android draws the empty panel itself, before anything of Grabmux is loaded. So something is there soon after the press.
- `mobile/scripts/emulator/share-tests.mjs` measures it in each run.

## Reading the details of a video

The owner found this very slow on their own phone with version 1.0.0 of the test app (2026-12-25).
Most of the work is starting yt-dlp and understanding the script of YouTube's player. Both are faster
since GM-220, and the result is the same, so no quality is lost. Measured on 2026-12-25 on the virtual
phones with the real script of YouTube's player, and not with a real video:

| Step                                                | Android 16, virtual | Android 10, virtual |
| --------------------------------------------------- | ------------------- | ------------------- |
| Starting yt-dlp before                              | 0.55 s              | 0.55 to 0.85 s      |
| Starting yt-dlp now                                 | 0.24 s              | 0.21 to 0.34 s      |
| Fetching and understanding the player before        | 4.5 s               | 3.8 to 7.1 s        |
| The same now, for the first video                   | 4.5 s               | 3.8 to 5.7 s        |
| The same now, for each later video with this player | 0.6 s               | 0.5 to 0.7 s        |

- `mobile/src/backend/start-script.ts` unpacks yt-dlp once and keeps Python's translation of it.
- yt-dlp keeps the prepared player in Grabmux's cache, at most five. YouTube changes its player every
  few days, and then the next video takes the longer way once.
- If streams are missing because the player was not understood, the video is read again without what
  was kept.
- YouTube's own answers take time too, and nothing here makes them faster. That is why "Save now"
  does not wait for the details.
- To measure again, put `[speed]` into the message of a commit to the branch.

How long a real video takes needs YouTube and a real phone (GM-097).

## Motion during a download

Since GM-255 the yellow line glides from one report to the next. Measured on 2026-12-26 on the virtual phones, in ten
seconds of a short download, for the app itself:

| Animations | Android 16, virtual | Android 10, virtual |
| ---------- | ------------------- | ------------------- |
| On         | 29 % of one core    | 41 % of one core    |
| Off        | 5 % of one core     | 7 % of one core     |

- A virtual phone has no graphics chip, so the processor draws every picture itself. A real phone needs much less,
  which has not been measured yet.
- This was a download of 17 seconds, where the line never rests. A step of less than 0.4 % is not animated.
- Nothing is animated while the app is not visible.
- `mobile/scripts/emulator/motion-tests.mjs` measures it in each run.

Google shows a running download as a soft wave. GM-465 tried it, and left it out because of these numbers. They are from
2026-12-30, with Downloading open during a slowed download, four times on each of two virtual phones for each version of Android:

| Line          | Android 16: download | App, of one core | Android 10: download | App, of one core |
| ------------- | -------------------- | ---------------- | -------------------- | ---------------- |
| Flat, as now  | 69 to 71 s           | 29 to 35 %       | 68 to 71 s           | 44 to 53 %       |
| With the wave | 70 to 75 s           | 47 to 52 %       | 73 to 74 s           | 64 to 78 %       |

- Drawn by Android itself, without the rest of the app, the wave still cost this much. An earlier one, which moved a view, also
  kept screen readers from reading the page.
- On Android 10, 11 % of the pictures took over 100 ms with the wave and 4 % without it. On Android 16 it was 28 and 29 %.
- The springs of GM-475 did not make a difference that could be told from one run to the next.

Since GM-306 `touch-tests.mjs` also measures what follows a finger. On 2026-12-29, on the same virtual phones, half of the
pictures came within this time, and 90 % within the second one:

| Movement             | Android 16, virtual | Android 16, during a download | Android 10, virtual | Android 10, during a download |
| -------------------- | ------------------- | ----------------------------- | ------------------- | ----------------------------- |
| Between the parts    | 61 and 101 ms       | 69 and 101 ms                 | 36 and 69 ms        | 42 and 77 ms                  |
| Back from a page     | 73 and 200 ms       | 77 and 101 ms                 | 53 and 73 ms        | 53 and 69 ms                  |
| A panel              | 101 and 150 ms      | 109 and 150 ms                | 69 and 89 ms        | 57 and 85 ms                  |
| Scrolling Saved fast | 81 and 125 ms       | 77 and 117 ms                 | 53 and 81 ms        | 48 and 69 ms                  |

- A phone with 60 pictures in a second has 17 ms for each. Without a graphics chip nearly all of them are late, so these
  numbers only show whether a change makes it slower. The same run can differ by a third from one time to the next.
- A download makes nothing slower than that.
