# Reliability test

This page has the test with 50 real videos, and
[the faults that Grabmux has to survive](#faults-that-grabmux-has-to-survive).

The target is that at least 48 of 50 real videos (95%) download correctly. The owner
approves the list and the test runs on a home connection. It is never automatic.

**Result: 50 of 50 videos passed on 2026-12-23. The owner approved the list first.**

## Run it

```
npm run reliability
```

- It downloads one video at a time with the same code as the app, checks the file,
  writes down the result and deletes the file.
- It waits 20 to 40 seconds between videos.
- It stops at YouTube's bot check or when YouTube asks to slow down, and never tries
  again by itself. Run the same command later: finished videos are not downloaded again.
- It uses the test sign-in in `desktop/.dev/youtube-cookies.txt` if there is one.
- Results stay in `desktop/.dev/reliability.json`. Delete that file to begin again. A run is not
  continued with another version of Grabmux or yt-dlp, or with another choice about the sign-in.

A video passes when the file has picture and sound, the right length, and the
resolution and codecs that were asked for. Every video that fails is explained here.

## Put the result on the website

https://grabmux.app/reliability shows the last result of each app and every older one, also bad ones.

1. After the test on the PC, run `npm run reliability-page`. It adds the result to
   `website/src/content/reliability.json`: the date, the versions, whether a sign-in was used, how many
   videos were saved, and how many failed for which reason. No link, title, address or line of a log
   is taken along, and a check refuses anything else.
2. On a phone, paste the 50 links into the queue, with the quality that you test, and count. Then:

   ```
   npm run reliability-page -- --android 1.0.0 --engine 2026.12.12 --date 2026-12-28 --saved 48 --failed network=1 --failed extraction=1
   ```

   The numbers must add up to 50. If the test ended early, add `--stopped bot-check`, for example.
   A wrong command lists all choices and changes nothing.

3. Read what it prints. If you agree, bring the file to `main`, and the page follows in some minutes.

The page marks a result that is older than 60 days. Its pages are finished files, so a workflow asks
for a new build once a day, and the build happens only when a mark is missing
(`.github/workflows/website-release.yml`).

The result of 2026-12-23 was written into the file by hand from the text below. The test ran with the
code of version 0.1.0, before the first published version, as the commit of that day shows.

## Result of 2026-12-23

All 50 videos passed on the owner's PC and home connection, signed in with the test
session, with yt-dlp 2026.12.12, Deno 2.9.9 and FFmpeg n9.1-7-gb19b76de55. YouTube's bot
check did not appear in this run. That says nothing about other days or connections.

Some files are smaller than the quality in the table, because Grabmux uses the next lower
resolution when a video does not have the one that was asked for:

- Video 19 was saved at 1080p instead of 2160p.
- Videos 37, 38 and 44 were saved at 360p instead of 480p. The lists that YouTube gave
  for 37 and 44 were read again, and neither had a 480p stream. Video 16, read the same
  way, had one. So this run saved no file at 480p.

The test compares each file with the resolutions that YouTube offered to yt-dlp. It cannot
see whether YouTube's own player offers more.

## Faults that Grabmux has to survive

Each line is something that goes wrong on real devices, with the test that makes it happen. A fault counts as
survived when it has such a test, because nothing is published while a test fails. The tests in "renewal-scenes" run in both apps. "On Windows only" means that the
phone runs the same shared code, but nobody has tried it on a phone. That counts as not survived there.

| Fault                                                              | Windows                                                                                | Android                                                      |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| The internet is gone for 5 or 30 minutes                           | lost-internet.spec: waits for the internet                                             | connection-tests: waits for the internet                     |
| The connection drops again and again for a moment                  | network-drops.test: goes on by itself after short drops                                | faults: goes on by itself after short drops                  |
| The connection goes silent or breaks off while a part is saved     | part-faults.test: is saved without a hole                                              | parts: goes on with a part when the connection               |
| One site breaks off while others answer                            | network-drops.test: does not wait for a site                                           | faults: does not wait for a site                             |
| Wi-Fi is gone, and mobile data is not wanted                       | metered.spec: waits while the connection costs data                                    | connection-tests: waits for Wi-Fi                            |
| The device sleeps or its screen goes off                           | lost-internet.spec: waits for the internet, and goes on by itself when the PC wakes up | app-tests: goes on behind other apps with the screen off     |
| YouTube asks for proof (bot check)                                 | bot-check.test: asks YouTube nothing more                                              | bot-check.test: warns after a restart                        |
| A program never answers while it downloads                         | hung-programs.test: names a video that could not be downloaded                         | faults: names a video that could not be downloaded           |
| A program never answers while it joins picture and sound           | hung-programs.test: keeps the streams                                                  | faults.test: keeps the streams                               |
| A program never answers while it converts                          | hung-programs.test: saves the original sound                                           | faults.test: saves the original sound                        |
| Grabmux is ended by force during a download                        | cut-off.spec: says that it was stopped                                                 | connection-tests: goes on with one press                     |
| Grabmux ends between the finished file and the history             | cut-off.test: lists a finished file                                                    | faults.test: lists a finished file                           |
| Grabmux is ended while it records a stream                         | live-streams.test: keeps a recording that was cut off                                  | live.test: saves a recording that Android ended              |
| Grabmux is ended again and again while it starts                   | updates.spec: a new version that is ended again and again                              | update-tests: loses nothing                                  |
| The app is swiped away or its window is closed                     | hidden.spec: the close button asks                                                     | app-tests: goes on after the app was swiped away             |
| The app is opened again while it still works                       | cannot happen                                                                          | reopen-tests: is drawn whole each time it is opened again    |
| The window or a page has an error                                  | crash.spec: shows a calm page                                                          | crash.test: shows a calm page                                |
| The window crashes                                                 | crash.spec: brings a crashed window back                                               | cannot happen                                                |
| The code behind the page has an error                              | crash.spec: asks once after an error                                                   | crash.test: stays open after an error                        |
| Android's own part of the app has an error                         | cannot happen                                                                          | app-tests: keeps a crash                                     |
| The history is damaged, and there is a good copy                   | damaged.spec: goes back to the last good copy                                          | update-tests: goes back to the good copy                     |
| The history is damaged, and there is no good copy                  | damaged.spec: begins with empty lists                                                  | damaged-start.test: offers only empty lists                  |
| The history is from a newer version                                | database.test: refuses a database from a newer version                                 | update-tests: says that the database is from a newer version |
| yt-dlp is missing or damaged while Grabmux is open                 | broken-programs.test: repairs a damaged yt-dlp                                         | connection-tests: repairs yt-dlp                             |
| Deno is missing                                                    | broken-programs.test: repairs yt-dlp and Deno                                          | cannot happen                                                |
| A new yt-dlp fails its test or was changed on the way              | renewal-scenes: keeps the old version if the new one                                   | renewal-scenes: keeps the old version if the new one         |
| A site changes, and only a newer yt-dlp can read it                | renewal.test: renews when a video cannot be read                                       | renewal-scenes: waits a day with a new version, but not      |
| A site fails after yt-dlp was renewed                              | renewal.test: goes back when only the new version                                      | renewal-scenes: goes back once                               |
| A program cannot be repaired                                       | broken-programs.test: names the program                                                | faults.test: names the program                               |
| The drive is full while a video is saved                           | folder-problems.test: continues in another folder                                      | function-tests: says that the phone is full                  |
| The drive is full while the history is written                     | full-drive.test: says that a video is saved but not listed                             | faults.test: says that a video is saved but not listed       |
| The drive or the chosen folder is gone                             | folder-problems.test: continues when a removed drive                                   | function-tests: saves in a folder that the person chose      |
| The save folder is read-only                                       | folder-problems.test: continues when a read-only folder                                | cannot happen                                                |
| The drive or card takes no file over 4 GB                          | save-folder.test: asks the drive only about a large file                               | saved-files: knows a memory card                             |
| Logs fill the drive                                                | log-files.test: keeps no more than 50 MB                                               | faults.test: keeps no more than 200 logs                     |
| A site states a wrong length, and the file is complete             | real-length.test: saves the complete video                                             | faults: saves a complete video of which the site states      |
| A stream is cut off, and the site states a wrong length            | real-length.test: refuses streams that are cut off                                     | faults: tells a stream that is cut off from a complete one   |
| A partial file is damaged                                          | resume.test: finds damage                                                              | faults: finds damage                                         |
| The device was off at the chosen start time or restarted before it | schedule.spec: says that the queue did not start                                       | function-tests: still knows the chosen time                  |
| Android ends the work after its limit for a day                    | cannot happen                                                                          | list-tests: waits when Android ends the work                 |
| Work ends as soon as it has begun, 200 times                       | cannot happen                                                                          | quick-work: is not closed by Android                         |
| 3,000 videos wait and 5,000 are saved                              | large.spec: opens quickly                                                              | many-videos: reads a queue of 3,000                          |
| Eight hours with an accident every few minutes                     | long-run.test: loses no video in eight hours                                           | long-run.test: loses no video in eight hours                 |

### Sites that lie, stall and break off

`desktop/tests/engine/faulty-sites.test.ts` saves a video from a stand-in for each of the 18 sites that Grabmux knows
and for one that nobody tested. The real yt-dlp and FFmpeg do the work, and a server on the same computer plays the
site. It says what the samples in `desktop/tests/samples` say and has every kind of file that the sites have. Then it
does one of the 21 things in `site-faults.ts`: it states a wrong length or size, breaks off, goes silent, is busy,
refuses, ends early, sends a web page, or has another video after a break.

Each time there are only two true ends. Either the file has every picture of the video from start to end, or Grabmux
says the true reason and leaves nothing that looks finished.

- Before a change, every site has three of the faults. Each night the workflow "Faulty sites" tries all of them. A
  failure names the site and the fault, and GitHub sends an email.
- `GRABMUX_ALL_FAULTS=1 npm run test:engine -- faulty-sites` in `desktop/` tries all of them at once, and
  `GRABMUX_SEED=1` takes three others.
- `untested-names.test.ts` sends every name of the sites that nobody tested once through the check of the link and
  through the reasons for a failure.

What these tests do not show:

- That a real site works. A site that changes tomorrow is found by [the 50-video test](maintenance.md#run-the-50-video-test)
  and by people, not here. The answers come from samples, and those of TikTok, Facebook, Instagram, X and Reddit were
  made up.
- That the names of untested sites work. Only the way through Grabmux is tried.
- That it is the same on a phone. The phone runs the same shared code, but the stand-ins are played on a PC only.
- Two faults of a video in small pieces: half of one piece is missing although the site never said how large it is,
  and one piece belongs to another video. Grabmux does not notice either of them.

### In the terminal and for AI apps

| Fault                                         | Test                                                  |
| --------------------------------------------- | ----------------------------------------------------- |
| Grabmux is not there                          | command.spec: says so when Grabmux is not there       |
| The settings cannot be opened                 | command.spec: says at once                            |
| Saving takes longer than a script may wait    | command.spec: stops when the time of a script is over |
| Grabmux ends in the middle of a command       | command.spec: says so when Grabmux ends               |
| Three commands at once beside the open window | command.spec: answers three terminals                 |
| A command is stopped with Ctrl+C              | command.spec: Ctrl+C stops the download               |
| A site is too slow for an answer in time      | ai-answers.spec: answers in time about a slow site    |
| Grabmux ends while an AI app saves videos     | ai-answers.spec: knows what became of its videos      |
| An AI app asks after Grabmux was closed       | command.spec: answers an AI app                       |
| A site asks an AI app for a proof             | ai-finds.spec: searches YouTube and lists a channel   |
| A saved file is gone when an AI app looks     | ai-finds.spec: looks into saved videos                |
| One link of a text file does not work         | terminal.spec: saves the links of a text file         |
| The file of links is no list                  | terminal.spec: refuses a file that is no list         |

### Survived

Before a version is published, its line is written here, and `shared/tests/problems/faults.test.ts` counts again. A version
comes out only when no number got worse. The versions before this table were not counted.

| Version | Windows  | Android  | Terminal and AI apps |
| ------- | -------- | -------- | -------------------- |
| next    | 39 of 39 | 40 of 40 | 13 of 13             |

## Videos

The videos are from the channels of Blender and NASA. Blender's, and most of NASA's,
were found with YouTube's Creative Commons filter on 2026-12-22. The NASA Shorts were
not checked for that. NASA says that its own material is generally free of copyright,
but music or footage from others in it may not be.

| Nr  | Video                                                                                                           | Channel          | Length  | Quality        |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------------- | ------- | -------------- |
| 1   | [NASA's Mission to Asteroid Apophis](https://www.youtube.com/shorts/4e0DFvy2MyQ)                                | NASA Goddard     | Short   | Best           |
| 2   | [Goddard Glossary: Coronagraph](https://www.youtube.com/shorts/HFnOZfDeKPU)                                     | NASA Goddard     | Short   | Best           |
| 3   | [The Tale of the Phantom Planet](https://www.youtube.com/shorts/FP9HhLsSScM)                                    | NASA Goddard     | Short   | Best           |
| 4   | [Goddard Glossary: Terminator](https://www.youtube.com/shorts/KsHNRgtsrNA)                                      | NASA Goddard     | Short   | Best           |
| 5   | [Goddard Glossary: Albedo](https://www.youtube.com/shorts/WyaVlX3aB7Q)                                          | NASA Goddard     | Short   | Best           |
| 6   | [Goddard Glossary: Umbra and Penumbra](https://www.youtube.com/shorts/sKd2G03702I)                              | NASA Goddard     | Short   | 1080p          |
| 7   | [NASA’s Illuminate: Why Is the Sun "Smiling"?](https://www.youtube.com/shorts/qj1hvYi-hmA)                      | NASA Goddard     | Short   | 1080p          |
| 8   | [NASA’s Illuminate: The Moon’s Tan Lines](https://www.youtube.com/shorts/TB64fBRlqK8)                           | NASA Goddard     | Short   | 720p           |
| 9   | [NASA Experiment to Track Space ‘Doughnut’ Encircling Earth](https://www.youtube.com/shorts/aMu8p_LX6i8)        | NASA Goddard     | Short   | Plays anywhere |
| 10  | [Behind the March 3rd Total Lunar Eclipse](https://www.youtube.com/shorts/6RdAf06UnCg)                          | NASA Goddard     | Short   | Plays anywhere |
| 11  | [Visualizing NASA's Next Lunar Flyby](https://www.youtube.com/shorts/TseGuyuVWKM)                               | NASA Goddard     | Short   | Plays anywhere |
| 12  | [NASA’s Illuminate: Sun Rips Comet’s Tail in Half](https://www.youtube.com/shorts/2LS180A0Q_E)                  | NASA Goddard     | Short   | Audio only     |
| 13  | [Elephants Dream - 10 years of open movies](https://www.youtube.com/watch?v=kPdv44HtEoA)                        | Blender          | 0:37    | Best           |
| 14  | [Blender 2.90 - Features Reel and Showcase](https://www.youtube.com/watch?v=ZbvTS1pmN0s)                        | Blender          | 1:00    | Best           |
| 15  | [TDRS Video Clip](https://www.youtube.com/watch?v=xfUlJW1HJcw)                                                  | NASA STI Program | 1:02    | Best           |
| 16  | [Blender 4.2 LTS - Showcase Reel](https://www.youtube.com/watch?v=jTVG5kdHRQQ)                                  | Blender          | 1:40    | Best           |
| 17  | [Blender 5.2 LTS - Showcase Reel](https://www.youtube.com/watch?v=gqfLYIJMv7I)                                  | Blender          | 1:50    | Best           |
| 18  | [Blender 3.6 LTS - Reel](https://www.youtube.com/watch?v=BnY2JdBrvaI)                                           | Blender          | 1:25    | Best           |
| 19  | [Blender 4.0 - Reel](https://www.youtube.com/watch?v=eoY1Mc70uTo)                                               | Blender          | 1:25    | 2160p          |
| 20  | [Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film](https://www.youtube.com/watch?v=aqz-KE-bpKQ) | Blender          | 10:35   | 1440p          |
| 21  | [Blender 2.93 LTS - Features Reel Showcase](https://www.youtube.com/watch?v=fxNlpQYRz7s)                        | Blender          | 1:10    | 1080p          |
| 22  | [Blender 3.0 - Features Reel Showcase](https://www.youtube.com/watch?v=QRqY_20ti9A)                             | Blender          | 1:33    | 1080p          |
| 23  | [Blender 2.83 LTS - Features Showcase](https://www.youtube.com/watch?v=YbL-rJv3BpI)                             | Blender          | 1:06    | 720p           |
| 24  | [Humane Rigging DVD Trailer](https://www.youtube.com/watch?v=ejNMjg5b1lg)                                       | Blender          | 1:34    | Plays anywhere |
| 25  | [Blender Grease Pencil Reel](https://www.youtube.com/watch?v=hzqD4xcbEuE)                                       | Blender          | 2:18    | Plays anywhere |
| 26  | [HERO Blender Grease Pencil Showcase](https://www.youtube.com/watch?v=pKmSdY56VtY)                              | Blender          | 3:57    | Best           |
| 27  | [NASA ScienceCasts: T2AR on the ISS](https://www.youtube.com/watch?v=o77I18xl4H0)                               | NASA Science     | 1:36    | Best           |
| 28  | [NASA ScienceCasts: A Sunset Sky Show](https://www.youtube.com/watch?v=25J4sDgj81A)                             | NASA Science     | 2:19    | Best           |
| 29  | [NASA ScienceCasts: Eye on Neptune](https://www.youtube.com/watch?v=Jh_XdGEokfc)                                | NASA Science     | 3:15    | Best           |
| 30  | [NASA - SDO Catches Surf Waves on the Sun](https://www.youtube.com/watch?v=IzGu9AdEqxA)                         | NASA Goddard     | 3:25    | Best           |
| 31  | [Blender Demo Reel 2013](https://www.youtube.com/watch?v=1XZGulDxz9o)                                           | Blender          | 3:21    | Best           |
| 32  | [NASA ScienceCasts: Solving Earth’s Mysteries](https://www.youtube.com/watch?v=LCJ78OY2jwc)                     | NASA Science     | 3:14    | 1080p          |
| 33  | [NASA ScienceCasts: Something for Every Sky Watcher](https://www.youtube.com/watch?v=t8pNAuKnXEI)               | NASA Science     | 3:34    | 1080p          |
| 34  | [Watching Rising Seas From Space](https://www.youtube.com/watch?v=z2UKvrU5rOk)                                  | NASAJPL Edu      | 1:59    | 1080p          |
| 35  | [NASA ScienceCasts: Unlocking the Origins of the Universe](https://www.youtube.com/watch?v=RU-i523fflU)         | NASA Science     | 3:11    | 720p           |
| 36  | [NASA ScienceCasts: Shedding Light on Black Holes](https://www.youtube.com/watch?v=lNIZ_xGt6o4)                 | NASA Science     | 4:07    | 720p           |
| 37  | [ScienceCasts: Amazing Moons](https://www.youtube.com/watch?v=CQjZf2bW9XQ)                                      | NASA Science     | 4:17    | 480p           |
| 38  | [NASA ScienceCasts: New Science from Jupiter](https://www.youtube.com/watch?v=txNjILemtsw)                      | NASA Science     | 4:48    | 480p           |
| 39  | [ScienceCasts: Electric Blue Sunsets](https://www.youtube.com/watch?v=EAVJrLRBRPY)                              | NASA Science     | 3:36    | Plays anywhere |
| 40  | [ScienceCasts: Readying the Webb Telescope for Launch](https://www.youtube.com/watch?v=pKzmqlkPvzo)             | NASA Science     | 3:37    | Plays anywhere |
| 41  | [Picturing Earth: Astronaut Photography In Focus](https://www.youtube.com/watch?v=1TtdOVbWjXo)                  | NASA Earth       | 6:46    | Plays anywhere |
| 42  | [NASA ScienceCasts: Big Questions About Small Worlds](https://www.youtube.com/watch?v=P4gXeF_SmsU)              | NASA Science     | 4:56    | Audio only     |
| 43  | [Blender 4.0 New Features Official Overview](https://www.youtube.com/watch?v=LcQkk7NbOoY)                       | Blender          | 11:34   | 720p           |
| 44  | [Blender Conference 2022 - Closing event](https://www.youtube.com/watch?v=rtklSKVBdVc)                          | Blender          | 12:34   | 480p           |
| 45  | [Blender 3.6 LTS - New Features Overview](https://www.youtube.com/watch?v=0-LiGWgKRgk)                          | Blender          | 14:03   | 1080p          |
| 46  | [The Secret of Making High-Quality Art](https://www.youtube.com/watch?v=qMH_J_vcoqE)                            | Blender          | 17:02   | 360p           |
| 47  | [What's New in Blender 4.4! Official Overview](https://www.youtube.com/watch?v=-eqPs-boihU)                     | Blender          | 21:05   | Plays anywhere |
| 48  | [World Building in Blender - Ian Hubert](https://www.youtube.com/watch?v=whPWKecazgM)                           | Blender          | 35:45   | 360p           |
| 49  | [import bpy: modern add-on development](https://www.youtube.com/watch?v=GP53gDHGiIQ)                            | Blender          | 1:22:30 | 360p           |
| 50  | [NASA ARSET: Global Air Quality Forecasting by NASA, Part 2/3](https://www.youtube.com/watch?v=OgWJtSx-sr0)     | NASA Video       | 1:42:12 | Audio only     |
