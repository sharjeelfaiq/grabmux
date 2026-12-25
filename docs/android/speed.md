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

Reading the details of a real video needs YouTube and a real phone (GM-097).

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
