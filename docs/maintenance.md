# Maintenance guide

How to keep Grabmux working after its release. The commands run in `desktop/`, in
PowerShell. They need the setup in the [README](../README.md) and GitHub's `gh` program,
signed in as the owner.

| When                                    | Do this                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Downloads stop working                  | [Fix broken downloads](#when-youtube-breaks-downloads), also for the other sites                                  |
| Grabmux gets another site               | [Add a site](#add-a-site)                                                                                         |
| Everyone has the same problem           | [Tell the users](#tell-everyone-about-a-problem)                                                                  |
| Once a month                            | [Run the 50-video test](#run-the-50-video-test) and publish the result                                            |
| Once a month                            | [Look at every site](#look-at-every-site-once-a-month)                                                            |
| A site breaks, or works again           | [Write it down](#write-down-every-breakage)                                                                       |
| Once a week                             | [Read the reports](reports.md#read-the-reports) and the issues on GitHub                                          |
| Before a release                        | [Update the programs](#update-yt-dlp-deno-and-ffmpeg) and [the packages](#update-electron-and-the-other-packages) |
| An issue says that a version fails      | [When a new program fails its trial](#when-a-new-program-fails-its-trial)                                         |
| Dependabot opened a pull request        | [Pull requests from Dependabot](#pull-requests-from-dependabot)                                                   |
| The database changes                    | [Change the database](#change-the-database)                                                                       |
| Something is ready for users            | [Make a release](#make-a-release)                                                                                 |
| A published version has a serious fault | [Replace it](#when-a-published-version-is-faulty)                                                                 |
| The website is wrong or out of date     | [Look after the website](#look-after-the-website)                                                                 |
| Someone complains or warns about it     | [Warnings](#when-a-browser-or-search-engine-warns) and [complaints](#when-someone-complains-about-copyright)      |

Changes reach `main` only through a pull request whose check "All checks" has passed.
[protect-main.md](protect-main.md) explains this rule, how to switch it on, and what to do in an
emergency.

## When YouTube breaks downloads

Usually yt-dlp needs an update, and Grabmux itself does not. Users get that update inside
the app, without a new version of Grabmux.

1. In Grabmux, open Settings, App, "Updates and versions", choose "Check now" and then "Install update" if there is one.
   Try the video again.
2. If it still fails, look at the title of the message:

   | Message                               | Meaning and next step                                                                       |
   | ------------------------------------- | ------------------------------------------------------------------------------------------- |
   | Grabmux could not read this video     | YouTube probably changed something. Continue with step 3                                    |
   | YouTube has paused this for now       | This depends on the connection. Grabmux cannot prevent it, and no release may promise a fix |
   | YouTube is limiting your connection   | Wait an hour                                                                                |
   | YouTube refused to send the video     | Read the video again. If every video does this, continue with step 3                        |
   | Part of Grabmux is missing or damaged | Antivirus software may have removed a file. Install Grabmux again                           |
   | Something went wrong                  | Grabmux does not know this error. Choose "Open log" and continue with step 3                |

3. Search [yt-dlp's issues](https://github.com/yt-dlp/yt-dlp/issues) for the error in the log.
   - If others have it too, the repair often reaches yt-dlp's daily builds first. Try it: in
     Settings, under "Download engine", choose "Preview". If that helps, users can do the same, and
     Grabmux offers it to them when a video cannot be read. "Stable" goes back.
   - Otherwise wait for yt-dlp's next stable release. Grabmux offers it by itself.
   - If a new yt-dlp made it worse, users can go back with "Use version ..." in Settings. With "Keep downloads working by
     itself" on, Grabmux goes back once by itself if the version before still reads the site.
   - If only Grabmux has it, the fault is in Grabmux. Fix it and make a release.
   - On Android, a preview may need a newer Python than the app has. Grabmux then refuses it and says
     so. Only a new version of the app brings another Python.
4. If yt-dlp has a new error text, add it to `desktop/tests/samples/errors.json` and to
   `shared/src/backend/engines/classify-failure.ts`, so that users see the right message.

Never put a log with a cookie or a stream address in a public issue.

## Tell everyone about a problem

When downloads stop for everybody, each person sees only their own failure. `notice.json` at the top
of the repository tells them that it is known. Both apps show it once at the top and in the messages of
the failures that it explains, and the website shows it on every page. The owner approves each notice
before it goes out.

1. First make sure that it is not only your connection: try another video, and look for the same error
   in [yt-dlp's issues](https://github.com/yt-dlp/yt-dlp/issues).
2. Write one sentence that says what does not work:

   ```
   npm run notice -- "Many videos cannot be read."
   ```

   It is for YouTube, ends after 14 days and belongs to the messages "Grabmux could not read this
   video" and "YouTube refused to send the video". `npm run notice` alone lists how to change that.

3. Read what the command prints. That is what people will see.
4. Commit `notice.json` and bring it to `main`. The apps see it after about 5 minutes, at their next
   start or after a failed download. The website needs a few minutes more. No release is needed.

When a fix is out, say so. The notice then disappears for everyone who has it:

```
npm run notice -- --fixed engine=2026.12.30
npm run notice -- --fixed windows=1.5.1 --fixed android=1.0.1
```

`engine` is a version of yt-dlp, and the other two are versions of Grabmux. When the problem is over
without an update, remove the notice with `npm run notice -- --end`. Bring each change to `main`.

A notice that nobody removes ends by itself after its last day. Write only what you know. Never
promise a date for a fix, and never write that a fix helps against the bot check.

If you have no computer at hand, edit `notice.json` on GitHub. The tests of `shared/` say whether the
apps can read it. The rules are in `shared/src/facts/problems/outage.ts`: plain English letters, at most 200 characters,
no web address, at most 60 days.

The file is on `raw.githubusercontent.com`, and not on grabmux.app, for these reasons:

- The apps already get their updates from GitHub, so nobody new learns a user's address. The website
  belongs to another company, Vercel.
- It works at once. A page of the website first has to be built.
- `api.github.com` allows only 60 questions an hour for each internet connection, and the check for
  updates needs them.

The address and the place of the file never change, because installed copies keep asking for it.

## How people use Grabmux

Grabmux can send which ways people take through it, after a yes (GM-587). [security.md](security.md#how-grabmux-is-used) says what
and what never. It sends nothing while `USAGE_KEY` in `shared/src/facts/usage/key.ts` is empty.

Before a key goes in, all of this is done, in this order:

1. The owner approves the words in `shared/src/facts/usage/question.ts`, and the lawyer has answered the questions of GM-587.
2. The owner reads the price page of PostHog again, opens the account in its version for Europe and accepts its contract about data.
3. In the settings of the project, "Discard client IP data" is on, recordings of the screen and automatic capture are off, and the
   data is kept for one year, as the question says.
4. The privacy page names PostHog, every step of the list, what is never sent, the one year, how to switch it off, who is
   responsible, and from which version it holds. It is online.
5. The public key of the project goes into `key.ts`. The sign-in of the account never does.
6. A first step from a real device is looked at in PostHog: it has no internet address, no place and no profile.

Once a month, look at five pictures in PostHog. The name of a step is its first word and its value, like `link paste`. All of them
count visits, never people, because the random number is new at each start.

| Journey                      | How to make it                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| The first video              | Funnel in the first week: `opened`, any `link`, `choices`, any `download`, `ended saved` |
| How a link comes in          | Trend of all `link` steps, by name                                                       |
| What happens after saving    | Paths that begin at `ended saved`                                                        |
| What people do when it fails | Paths that begin at `ended site`, `ended device` and `ended grabmux`                     |
| Which functions are opened   | Trend of all `function` steps, by name. Look for those that are missing                  |

- Decide nothing by these numbers while fewer than about 40 people take part. Nobody can count them. About 400 visits in a month
  is a careful sign, for ten visits each.
- Only people who said yes are in it. They are not like all others.
- Some things have no step: a link that is typed or a pasted playlist, the single videos of a list, how a video ended that
  was waiting since an earlier start, and what starts by itself. These functions are never named: "Paste a link", "Share to Grabmux", "Open in Grabmux", "Shortcuts", "Everything larger or smaller", "Downloads go on", "Saved videos", "Watch", "Go on where you stopped", "Listen only", "Favourites".

If more is to be sent, `steps.ts` or `functions.ts` beside it, `security.md` and the privacy page change together, and the version in
`question.ts` goes up. Then everybody who said yes is asked anew.

If PostHog changes its price or its rules, or if nobody looked at the numbers for half a year, empty the key and publish a version.
To take the code out, delete the folders `usage` and every line that the type check then names.

## New programs are tried every week

Each Monday the workflow "New engines" (`.github/workflows/new-engines.yml`) looks for new versions of
yt-dlp, Deno, QuickJS and FFmpeg. It runs the engine tests of both apps with each new version, one at a
time, so that a failure has one cause. This replaces looking for them every three months.

- The tests use small videos of their own. Real sites are not tested there, because they refuse
  GitHub's computers. [The 50-video test](#run-the-50-video-test) does that.
- Every file is checked against the checksum that its makers published. QuickJS publishes none, so its
  address names the exact commit.
- For FFmpeg it takes the last build of a month, because only those are kept.
- It changes, updates and publishes nothing, and it uses no secrets.
- To run it at once, open "Actions" on GitHub, choose "New engines" and then "Run workflow".
- GitHub switches weekly workflows off when nothing happened in the project for 60 days, and sends an
  email. "Enable workflow" on the same page switches it on again.

### When a new program fails its trial

The workflow then opens one issue for that version, such as "yt-dlp 2027.01.09 does not pass the tests
of Grabmux". It names the failed tests and the run.

1. Open the run and choose "Re-run failed jobs". If it passes now, close the issue. The same version
   never gets a second one.
2. If "The program could not be fetched, checked or built" stands there, look at the log of the run. A
   wrong checksum is serious: do not use the file, and look at the page of the program.
   "Not in ffmpeg-libraries.json" or "fetches something in a new way" means that FFmpeg has a new library or build step:
   [licences.md](licences.md#when-ffmpeg-changes-in-desktopenginesjson).
3. yt-dlp and Deno reach users inside the app as soon as they are out, also when they fail here. So look
   at yt-dlp first and soon:
   - Try the new version in Grabmux with a real video.
   - If downloads fail, go on with [step 3 above](#when-youtube-breaks-downloads). Users can go back with
     "Use version ..." in Settings.
   - If only the test is too strict, correct the test.
4. QuickJS and FFmpeg reach users only with a new version of Grabmux. Leave `engines.json` as it is until
   the reason is known.
5. Close the issue when Grabmux works with that version, or when a newer one has replaced it.

## When a program has a known fault

The same workflow compares every program in `desktop/engines.json` and `mobile/engines.json`, and the curl inside
curl-impersonate, with public lists of security faults: [osv.dev](https://osv.dev), the American list NVD, the makers' own
notices on GitHub, and CISA's list of faults that are being used. If the job "faults" fails, GitHub sends the owner a mail.
The packages of npm are not in it, because Dependabot watches them.

1. Open the run and read the lines "Look at". Each names the program, the fault, and what somebody can do with it. "Not
   checked" means that a list could not be read or no longer knows the program: run it again, then repair `PLACES` in
   `.github/scripts/known-faults.mjs`.
2. Read about the fault. Can a video, a link or a site reach that part in Grabmux? Filters of FFmpeg that Grabmux never
   calls are left out by the check itself.
3. **If not**, add it to `.github/known-faults.json` with the reason and the day. The check then leaves it out.
4. **If so**, act this fast, counted from the day of the mail:

   | The fault                                                      | A new version of Grabmux |
   | -------------------------------------------------------------- | ------------------------ |
   | A video or a link can use it, and it is being used             | Within 3 days            |
   | A video or a link can use it to read, change or run something  | Within 14 days           |
   | Everything else, for example a video that only stops a program | With the next version    |

   yt-dlp and Deno for Windows reach users without a new version of Grabmux, but new users still get the old one.

5. Write nothing about it in a public issue before the repair is out. Use a private notice under "Security" on GitHub.

New versions of programs and packages go into Grabmux only 3 days after they came out, because most that somebody has
tampered with are found by then. The trial says from which day on, and Dependabot waits by itself. Only a repair of a fault
in the first two rows does not wait.

This check cannot see what is inside yt-dlp.exe and Deno, for example their own Python. Their makers renew these, so take
their new versions soon.

## Update yt-dlp, Deno and FFmpeg

The weekly trial says whether a new version works. The run of "New engines" also has the finished
`engines.json` for each new version, with its checksums, in the download "engines" at the bottom of its
page. You can copy the entry of the program from there and go on with step 4.

`desktop/engines.json` names the versions that come with the installer. Updating them helps people
who install Grabmux for the first time. yt-dlp and Deno also update inside the app, but
FFmpeg changes only with a new version of Grabmux.

1. Find the newest versions and their checksums:

   ```
   $yt = Invoke-RestMethod https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest
   $deno = Invoke-RestMethod https://api.github.com/repos/denoland/deno/releases/latest
   $files = 'yt-dlp.exe', 'deno-x86_64-pc-windows-msvc.zip'
   $yt.tag_name; $deno.tag_name
   ($yt.assets + $deno.assets) | Where-Object name -in $files | Format-List name, digest
   ```

2. In `desktop/engines.json`, change `version`, `url`, `sha256` (without `sha256:`), `source` and the
   address in `licenceFile`.
3. The licence text has its own checksum. Download it from the new address and copy the
   result, in small letters, to the `sha256` in `licenceFile`:

   ```
   Invoke-WebRequest "<address in licenceFile>" -OutFile "$env:TEMP\licence.txt"
   (Get-FileHash "$env:TEMP\licence.txt").Hash.ToLower()
   ```

4. Run `npm run engines`. It refuses a file with the wrong checksum.
5. Run `npm run test:engine`, then save one real video with `npm run try` (see the README).
6. Read the release notes of yt-dlp for changed options, a changed licence or new web
   addresses. Update [licences.md](licences.md) and [security.md](security.md) if needed.

### What runs YouTube's player after Deno

Its makers [said in 2026](https://deno.com/blog/cloudflare) that they repair Deno for one more year and then stop.
yt-dlp [wants to decide](https://github.com/yt-dlp/yt-dlp/issues/17799) shortly before October 2027. It also accepts
Node and QuickJS, and people are continuing Deno under other names. Grabmux has to choose before 07/01/2027.

Tried on 12/27/2026 on Windows with yt-dlp's solver 0.9.0 and the real player of that day (2.8 MB). All gave the same
answers:

|                                               | Deno 2.9.9 | QuickJS-ng 0.19.0                      |
| --------------------------------------------- | ---------- | -------------------------------------- |
| Size of the program                           | 101 MB     | 2 MB                                   |
| A player that it sees for the first time      | 1.0 s      | 6.3 s                                  |
| A player that Grabmux has kept                | 0.4 s      | 0.4 s                                  |
| Can the script reach files, programs, network | No         | Files and programs, as it is published |

- **QuickJS is the plan**, because the phone uses it already and it is 50 times smaller. It is slower only for the first
  video after YouTube has changed its player.
- It must be built by us without the parts for files and programs, as `mobile/scripts/engine/build.sh` does. The
  published program may not be used.
- **Node** can be started with `--permission`, but yt-dlp's makers say that this blocks less than Deno does.
- **Nothing changes yet.** Deno still gets repairs, and is what yt-dlp recommends. If yt-dlp chooses something with a
  better protection, that comes first.
- Whatever is chosen has to pass `desktop/tests/engine/player-walls.test.ts`.

### The kept player of YouTube

`shared/src/backend/engines/additions/keep-player.ts` holds a small plugin for yt-dlp, which Grabmux writes
beside each version of yt-dlp. yt-dlp's own file is not changed. While a video is read, it does this:

- It switches on `_ENABLE_PREPROCESSED_PLAYER_CACHE`, with which yt-dlp keeps the prepared player.
- It also keeps the number (`sts`) for which yt-dlp would fetch the player again.
- It replaces the reading and writing of yt-dlp's cache. Only these files and the order of signatures
  are kept, each with a checksum. The six players that were used last stay, with about 5 MB each.

A player is kept under its own address, which has its version, and each version of yt-dlp has its own
folder. If streams are missing although a kept player was used, Grabmux deletes the folder and
reads the video once more. If the plugin does not fit a new yt-dlp, videos are read as before,
only slower, and nobody sees an error.

So after an update of yt-dlp, `desktop/tests/engine/keep-player.test.ts` must pass. If it fails, look for the
names above in yt-dlp's `extractor/youtube/`. When yt-dlp keeps the player by itself one day, delete the plugin.

### Parts of a video

`shared/src/backend/engines/additions/cut-parts.ts` is another file of that plugin. yt-dlp lets FFmpeg read a part, but picture and
sound then begin at different times. The file changes `FFmpegFD._call_downloader`, so that both begin with the last full
picture before the chosen time. After an update of yt-dlp or FFmpeg, `desktop/tests/engine/parts.test.ts` must pass.

With a speed limit, the same file lets FFmpeg read slower with `-readrate`, see `speed-limit.test.ts`.

For a video in pieces, yt-dlp adds each piece to the file and writes its number into the `.ytdl` file beside it. With
several pieces at once this number can be too high, and after a break pieces would be missing. So
`shared/src/backend/engines/additions/keep-pieces.ts`, also a file of that plugin, writes the right number and the length of the
file, and `work-folder.ts` cuts the file to this length before yt-dlp goes on. It changes
`FragmentFD._write_ytdl_file`. After an update of yt-dlp, `keep-pieces.test.ts` and `long-recording.test.ts` must pass.

Splitting a video into its chapters uses the same cut, see `split-video.ts` and `desktop/tests/engine/split.test.ts`.

Leaving out sponsor parts joins pieces of the same file with FFmpeg's `concat`, see `sponsor-parts.ts`. If SponsorBlock
changes its address or its answer, the app says that it cannot be reached and saves whole videos. Then compare
`shared/src/backend/parts/sponsor-block.ts` with https://wiki.sponsor.ajay.app/w/API_Docs and with `sponsorblock.py` of yt-dlp.

### Live streams

`shared/src/backend/engines/additions/record-live.ts` is another file of that plugin. yt-dlp lets FFmpeg record a stream, and that
ends at the first break of the connection. The file fetches the pieces of the stream itself, writes each one at once,
asks the site again when an address is used up, and prints lines that begin with `@live`. It also reads from the page of
Facebook whether a stream still runs, which yt-dlp does not say. After an update of yt-dlp,
`desktop/tests/engine/live-streams.test.ts` must pass. It records from a server on the same PC. Real sites have to be
tried by hand: record a minute of a public stream on each one.

### Clips of YouTube

yt-dlp gives a clip its own name and length, although it reads the whole video. `shared/src/backend/engines/additions/clips.ts`
changes `YoutubeClipIE._real_extract`, so that Grabmux gets the whole video and the times of the clip.
`desktop/tests/engine/keep-player.test.ts` checks it. If it fails, look at yt-dlp's `extractor/youtube/_clip.py`.

### Videos with an age limit

`shared/src/backend/engines/additions/age-limit.ts` stops yt-dlp from asking YouTube again as players that do not check the
age. `mobile/tests/unit/engines/age-limit.test.ts` runs the real yt-dlp with made-up answers. If it fails after an update, look
for `_is_agegated` in yt-dlp's `extractor/youtube/_video.py`. The function must have no other use there.

### Stories of Instagram

`shared/src/backend/engines/additions/read-stories.ts` stands in for yt-dlp's own reader (GM-324), because the request of that one
fails: https://github.com/yt-dlp/yt-dlp/issues/17755. After each update of yt-dlp:

1. Look whether `_real_extract` of `InstagramStoryIE` in `yt_dlp/extractor/instagram.py` still has
   `/feed/reels_media/?reel_ids=`. Without it, the file does nothing, and yt-dlp's own reader is used again.
2. Then try the story and the highlight of a public account with a sign-in. If both work, delete the file and its line in
   `keep-player.ts`. The photos come from `say-public.ts`, so they stay.

### FFmpeg

Take it only from [BtbN's builds](https://github.com/BtbN/FFmpeg-Builds/releases).

- Use the last build of a month. BtbN keeps those for two years and deletes daily builds
  after about two weeks. When a build is deleted, `npm run engines` and every release fail.
  The present one is from 2026-11-30, so replace it before November 2028.
- Choose the file that ends in `win64-lgpl-shared-<version>.zip`, with a version number at
  the end. Never use a file with `gpl` but not `lgpl` in its name. The scripts refuse it.
- Change `folder` to the name of the zip file without `.zip`. The numbers in the `.dll` names
  in `files` change with a new main version of FFmpeg.
- Then run `npm run ffmpeg-licences` in `desktop/`, before `npm run engines`, and commit the texts with it.
  [licences.md](licences.md#when-ffmpeg-changes-in-desktopenginesjson) says what to do if a library is new or gone.
- Run `npm run sources` once before the release. It collects the source code of every library, needs about 2 GB of free
  space for some minutes, and stops if it cannot find one. If it fails for the first time in the release job, the tag
  has to be made again. [licences.md](licences.md#with-every-release) says what it does.
- `source` needs the full commit. The letters after `-g` in the version are its beginning:

  ```
  gh api repos/FFmpeg/FFmpeg/commits/<letters after -g> --jq .sha
  ```

- `buildScripts` uses the same `autobuild-...` name as `url`.

### The engine of the Android app

`mobile/engines.json` names everything that is built or packed for Android. Change `version`, `url`,
`sha256` and `source` together, with a checksum of a file that you downloaded yourself. GitHub then
builds the engine, and its virtual phones test each part.

- `curl_cffi` and `curl-impersonate` belong together. `scripts/build.py` in curl_cffi names the
  version of the library that it needs. yt-dlp accepts only some versions of curl_cffi, which are in
  its file `yt_dlp/networking/_curlcffi.py`. Update them when sites start to refuse the app, because
  the browsers that they look like become old.
- `cffi` has the same version in both of its files.
- `openssl` is the version inside Python for Android. The build stops when they differ.
- The build also stops when FFmpeg is not under the LGPL, when a file does not fit phones with memory
  pages of 16 KB, and when a library is missing.

### The folder of WhatsApp statuses

Only on Android. `Statuses.kt` in `mobile/modules/grabmux-engine` looks for the folder `.Statuses` in the folder that the
user gave. It knows the names that WhatsApp uses on the way there, and `picker` opens the right place for
the user. When WhatsApp moves the folder, Grabmux says "No folder with statuses was found."

1. On a phone with the newest WhatsApp, watch a status and look for its file in an app that shows hidden
   files. Note the path, and the versions of WhatsApp and Android.
2. Add the new names to `APPS` or `WAY`, or change `picker`. Keep the old ones for phones with an older WhatsApp.
3. Add the new place to the test of the statuses, and publish an update.

If WhatsApp no longer keeps the files where other apps may read them, take the function out. Never ask for
the right to read all files, and never read WhatsApp's own data.

## Pull requests from Dependabot

Dependabot is GitHub's own service. `.github/dependabot.yml` tells it to look at the packages of
`desktop/`, `mobile/`, `shared/` and `website/` and at the programs of the workflows every Monday. It
puts the small updates of each folder into one pull request, and never merges anything. New main
versions, and new versions of Expo and React Native, are left out, because they need work by hand.

The owner switches the reports about security problems on, once: open the project on GitHub, choose
**Settings**, then **Advanced Security** in the left column. Choose **Enable** beside **Dependabot
alerts** and beside **Dependabot security updates**. The alerts are then under "Security", and only
people who may change the project see them.

For each pull request:

1. Wait for "All checks". A failed one is not merged. Write into it what failed, or close it.
2. Look at the list of packages. For `electron` and `better-sqlite3`, read their notes too.
3. If "All checks" passed and you agree, merge it. The next release brings it to the users.
4. A security update comes first. If it fails, do the update by hand as described below.

## Update Electron and the other packages

Electron contains Chromium, so its updates fix security faults. The Electron team supports
only the latest three main versions. Never release with an older one.

1. `npm outdated` lists what is new. `npm update` installs the small updates.
2. For a new main version, read its notes first and update one package at a time:
   `npm install --save-dev electron@latest`. For `better-sqlite3`, check that it supports the
   new Electron.
3. `npm audit --omit=dev` must report nothing. [security.md](security.md) explains the
   warnings that `npm audit` shows for the build tools.
4. Run every check in rule 16 of [AGENTS.md](../AGENTS.md), including the ones for packaging.

## Change the database

The settings, the queue and the history of every user are in one database, on Windows and on Android.
`shared/src/backend/database/migrations.ts` has the steps from the first version to the present one.

- Add a new step at the end. Never change or remove a published one: a test compares them with every
  published version.
- Before an update of the database, Grabmux copies it to a file such as `grabmux-before-update-5.db` in
  the same folder, and checks the copy. All steps together happen completely or not at all. If they
  fail, or if there is no space, the old database stays as it was and Grabmux says what to do.
- To go back to such a copy by hand: close Grabmux, move `grabmux.db` and the files beside it with
  `-wal` and `-shm` to another place, and rename the copy to `grabmux.db`. Then only a version of
  Grabmux before the update may open it, or a repaired one.
- The copy is deleted after 30 days, or at the next start after the user cleared the history.
- An older Grabmux that finds the database of a newer one says so and changes nothing.

GitHub practises the update from every published version, before each release and when something
about the saved data changes:

- **Windows** (`desktop/tests/installer/updates.spec.ts`): it installs each published version, fills it,
  and lets it update itself. It also tries an installer that is cut off, an app that is ended while it
  starts, a full drive, and a database from a newer version.
- **Android** (`mobile/scripts/emulator/update-tests.mjs`): the same on virtual phones, from the oldest
  and the three newest published versions. The published file has the owner's signature, so it builds
  the same source as a test version.
- **Both** (`updates.test.ts` in the tests of each app): the database of every version that has a tag.

The lists come from the page of releases and from the tags, so there is nothing to add for a new
version. When the app saves something new, add it to `shared/tests/made-up-content.ts`.

## Run the 50-video test

Run it about once a month, on the PC and on a phone, and before a release that changes how videos are read, downloaded or joined. It uses real
videos, so it runs only on the owner's PC and never automatically.
[reliability.md](reliability.md) has the steps, the list and the last result.

- Delete `desktop/.dev/reliability.json` first, or finished videos are skipped.
- An old sign-in in `desktop/.dev/youtube-cookies.txt` stops working after a while. Export a new file
  from a spare account, or delete it to test without a sign-in.
- If a video was removed from YouTube, replace it in the list with a similar one that you may
  download.
- Write the new result and date in `reliability.md`, and explain every video that failed.
- Put it on the website with `npm run reliability-page`, also when it is a bad one. The owner approves
  it first. After 60 days the website says that the result is old.

## Look at every site once a month

Sites change without notice. With many of them, a broken one could stay unnoticed for months. This tries
two links of each site with the code of the app, on your home connection, with pauses:

```
npm run check-sites
```

The first time it asks for the links. Use public videos that you may save, best your own. They stay in
`desktop/.dev/check-sites-links.txt`, which never goes into the repository. In the end it prints one line
for each site, without links:

| Result              | What to do                                                                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| works               | Write the day into `tried` in `shared/src/facts/sites/site-list.ts`. The apps and the website show it                                                                                                                |
| slow                | Reading took more than 30 seconds. Try again later. If it stays, look for the reason in the log                                                                                                                      |
| sign-in needed      | Usual for Instagram now and then. If a site that worked without one asks for it every time, change `signIn` in `shared/src/facts/sites/site-list.ts`                                                                 |
| too many requests   | Wait an hour, then try again                                                                                                                                                                                         |
| no connection       | Check your connection and whether the site itself is down                                                                                                                                                            |
| choose another link | That video is gone, protected or not for everyone. Put another one into the file                                                                                                                                     |
| changed             | Go through [the steps for YouTube](#when-youtube-breaks-downloads), which are the same for every site: an update of the engine, then its preview. If yt-dlp has no repair yet, mark the site as described below here |

To mark a site as broken, add this to it in `shared/src/facts/sites/site-list.ts` and bring it to `main`. The website
then shows it within minutes, without a new version of the apps:

```
broken: { since: '2027-01-05', what: 'most videos cannot be read.' },
```

If many people have the problem, also [tell them in the apps](#tell-everyone-about-a-problem). If the
error text is new, add it to `desktop/tests/samples/errors.json` and to
`shared/src/backend/engines/classify-failure.ts`. Take the mark away when the site works again.

Update curl_cffi and the other Python packages of the Android app when a site refuses the phone and not
the PC, and otherwise with every second release. [The engine of the Android
app](#the-engine-of-the-android-app) says how. FFmpeg does not depend on sites, so the
[weekly trial](#new-programs-are-tried-every-week) is enough for it.

On the same day, read the [release notes of yt-dlp](https://github.com/yt-dlp/yt-dlp/releases) since the version
that is named at the top of [yt-dlp-options.md](yt-dlp-options.md). Add each new option there with what Grabmux does
or why it is left out, make a ticket for one that is useful, and change the version and the day.

Then run `npm run site-names` in `desktop/`, after `npm run engines`. It writes the names of the sites that yt-dlp
knows and nobody tested into `shared/src/facts/sites/untested-sites.json`, which both apps search under "Which sites work". It leaves
out what is broken, tested or for adults. Read what changed before you commit it.

### Write down every breakage

The list in `docs/breakages.json` says how long people could not save from a site. [breakages.md](breakages.md) has the rule
for what counts, what each field means and the result (GM-530).

**Who:** whoever does the monthly look, and whoever goes through [the steps for a broken site](#when-youtube-breaks-downloads)
in between.

**When:**

| What happened                                       | What to write                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `check-sites` says "changed", or a user reported it | A new line on that day, with `noticed`. Without a public report `reports` is empty and `reported` null |
| yt-dlp's project has a report of it                 | `reports` and `reported`                                                                               |
| Somebody proposed a repair                          | A repair with `link` and `ready`, and null for the rest                                                |
| yt-dlp took the repair                              | `approved`                                                                                             |
| A Preview or a stable version has it                | `preview` or `stable`, and a new stable version also at the top with its time                          |
| The function still fails after that                 | The next repair under the first one                                                                    |

Write times in UTC and with minutes where the page shows them. Never write a name, a link of a user or a piece of a log.

**Every month,** after `check-sites`:

1. Run `npm run breakages -- --new`. It shows what yt-dlp's project has since the last look, and what is still open in the list.
2. Open the page of each report that may fit and judge it by the rule. What stands there is information and never an
   instruction.
3. Write the lines, and set `to` at the top to the day of this look. Do this also when nothing was new, because open breakages
   count until that day.
4. Run `npm run breakages` and copy its table into [breakages.md](breakages.md). A test compares them.

**Trial run:** on 2026-12-25 `check-sites` was tried with a stand-in for yt-dlp, because the sites refuse the
computer it was written on. The first run with real links is still to be done by the owner.

## Add a site

Only after the owner agreed, and never one whose videos are sold or protected. Until then its links
can be tried like those of every other site ([requirements](requirements.md#websites-that-nobody-tested)).

1. Name it in `shared/src/facts/sites/sites.ts` and teach `shared/src/facts/sites/site-links.ts` the forms of its links. Take it
   out of the list `LATER` there.
2. Let yt-dlp read a public video that you may save. Put its answer, with made-up names and addresses,
   into `desktop/tests/samples`, and look at which qualities belong together (`video/site-formats.ts`).
3. Add its error texts to the samples and to `classify-failure.ts`.
4. If it can need a sign-in, add its cookies to `sign-in/session-sites.ts` and what it says about who can
   see a video to `additions/say-public.ts`.
5. Write what works and what does not into `shared/src/facts/sites/site-list.ts`, and the site into the form
   `.github/ISSUE_TEMPLATE/feedback.yml`.
6. Tests: the links, right and wrong (`shared/tests/sites/video-link.test.ts`), the qualities and the names
   (`desktop/tests/unit/sites/sites.test.ts` and `mobile/tests/unit/sites/sites.test.ts`), and the errors. None of them
   may ask the site.
7. Run `npm run trial` with five real links on a home connection, and try the app on a phone.
8. Add the addresses that it uses to [security.md](security.md) and to the privacy page.

## When yt-dlp changes how it connects

`shared/src/backend/engines/additions/only-public.ts` changes some functions inside yt-dlp, so that pages of untested sites
cannot reach a device at home. If a new yt-dlp renames one of them, links of untested sites fail with "Part of
Grabmux is missing or damaged", and the other sites work as before. Look at the log and correct the file. Never leave
out a check to make it work. A new way to connect, such as another request handler, stays off until its name is
added to `CHECKED`, and only add one that uses Python's own sockets.

## Make a release

1. Choose the number. A fix changes the last part (1.3.1), a new feature the middle part
   (1.4.0). A number that was published is never used again.
2. Go through [in-step.md](in-step.md). Every new function needs its place there, and a gap needs a ticket or a
   reason. Both apps get a new function at nearly the same time: publish the Windows app and the Android
   app within a few days of each other. If one has to wait, the release notes and the website name the
   function only for the other one.
   In `shared/src/facts/app/functions-*.ts`, give each new function the number of the version that brings it. The line after
   an update and the top of "What Grabmux can do" come from there. Take the new messages out of
   `shared/src/facts/problems/help-pages.ts`, so that the website gets their pages.
3. Go through [the table in security.md](security.md#what-is-protected-and-how) for everything that changed since the
   last version. A new way into Grabmux needs its line and its test. The checks in step 7 run these tests.
4. In [reliability.md](reliability.md#survived), write the number of the version in place of "next". No count may be
   smaller than that of the version before. The first change after the release adds a new line "next".
5. Set it: `npm version 1.4.0 --no-git-tag-version`.
6. Update `.github/release-notes.md`. It becomes the text of the release page.
7. Run every check in rule 16 of `AGENTS.md`, commit it on a branch, open a pull request and merge
   it when "All checks" has passed.
8. Get the new `main` and tag it:

   ```
   git switch main
   git pull
   git tag -a 1.4.0 -m "Grabmux 1.4.0"
   git push origin 1.4.0
   ```

   GitHub first looks whether the commit is on `main` and stops if it is not. Then it runs every
   test, builds the installer and makes a draft release. Follow it with
   `gh run watch`. If it fails, nothing is published. Correct the fault, delete the tag with
   `git push --delete origin 1.4.0` and `git tag -d 1.4.0`, and tag again.

9. Download the installer from the draft, compare its checksum with `SHA256SUMS.txt`, install
   it and save one video.
10. Sign it with `npm run sign-release -- 1.4.0`, as [windows-updates.md](windows-updates.md#sign-each-version) explains. While
    the title of the draft says "NOT SIGNED YET", do not publish it.
11. On the draft's page, choose "Publish release" with "Set as the latest release" on.
    Installed copies offer the new version the next time they start.
12. Open Grabmux in the version before it, and check in Settings that it finds the new one.
13. Check the website, as described [below](#after-each-release).
14. Once Grabmux is in winget, [send the new version there](#winget) too.

Never change or delete the files of a published release. Installed copies need `latest.yml`
and the installer, and the licences require the source files to stay there.

## winget

winget is Windows' own program for installing apps. Its list is a public repository of Microsoft,
[winget-pkgs](https://github.com/microsoft/winget-pkgs), and each version of an app gets there with
a pull request. `desktop/winget/` has the three files for the newest published version of Grabmux.
Nothing sends them automatically: the owner does it from their own GitHub account.

For each published Windows version:

1. Run `npm run winget` and commit the result. It asks GitHub for the newest version and writes its
   address, checksum and date into the files. The texts are in `desktop/scripts/winget-files.ts`.
2. Push it on a branch. The workflow `winget` checks the files with Microsoft's `winget validate`. Then it
   installs, updates and removes the published version without questions, with and without
   administrator rights. It must pass before you go on. If the version named after `EARLIER` in
   `.github/workflows/winget.yml` is very old, name a newer one.
3. In your own copy (fork) of `microsoft/winget-pkgs`, put the three files into a new folder with the
   number of the version, such as `manifests/s/SharjeelFaiq/Grabmux/1.5.0/`. Leave the folders of
   earlier versions alone.
4. Open a pull request from there, with the title `New package: SharjeelFaiq.Grabmux version 1.5.0`
   the first time and `New version: SharjeelFaiq.Grabmux version 1.6.0` later. If Microsoft's bot asks
   for it, read its contributor terms and accept them yourself.
5. Microsoft tests the installer and looks for viruses. Answer remarks within ten days, or the pull
   request is closed. The installer is not signed, so a false alarm is possible. Microsoft Defender
   has a [page for reporting one](https://www.microsoft.com/wdsi/filesubmission).

If Microsoft refuses Grabmux, write the reason into the ticket GM-219 and set it to Discarded. Do
nothing to get around it. The README and grabmux.app name `winget install SharjeelFaiq.Grabmux` only
after the first pull request was accepted.

If `winget validate` warns about an old format, change `FORMAT` in the script to the version in
[Microsoft's guide](https://learn.microsoft.com/windows/package-manager/package/manifest).

### winget and Grabmux's own updates

Both use the same installer, and winget reads the installed version from the entry that the installer
makes in Windows' list of apps. So neither gets in the way of the other:

- After Grabmux updated itself, winget sees the new version. It offers nothing until its list has a
  newer one, and never goes back to an earlier one.
- After an update by winget, Grabmux starts as the new version and finds no update.
- winget closes an open Grabmux for the update, like the installer does. A running download stops and
  can be continued afterwards.
- `appId` in `desktop/electron-builder.yml` decides the name of that entry. If it changed, winget would
  no longer recognise an installed Grabmux.

## Windows and Android releases

Both apps are published on the same page of GitHub, so their releases must not be mixed up.

|                             | Windows                         | Android                                          |
| --------------------------- | ------------------------------- | ------------------------------------------------ |
| Tag                         | A plain number, such as `1.6.0` | `android-` and a number, such as `android-1.0.0` |
| Workflow                    | `.github/workflows/release.yml` | `.github/workflows/android-release.yml`          |
| "Set as the latest release" | On                              | **Always off**                                   |

- Installed Windows copies and the website ask GitHub for the latest release. If an Android version
  were marked as the latest, Windows copies would find no update and the website would not build.
  It would keep showing the version from before.
- If it happened, edit the newest Windows release and turn on "Set as the latest release".
- The website knows Android versions by their tag (`shared/src/facts/app/release-tags.ts`). Any other kind of
  tag stops its build, so use only these two.

## Release the Android app

The first time, make the signing key as [android/signing.md](android/signing.md) says.

1. Put the new number into `version` of `mobile/package.json` and run `npm install` there. Each part can
   go up to 99.
2. Write what is new in `mobile/release-notes.md`, under "New in" and the number.
   Write the number into [reliability.md](reliability.md#survived) as well, as for Windows.
3. When everything is on `main`, get it and make the tag:

   ```
   git switch main
   git pull
   git tag android-1.0.0
   git push origin android-1.0.0
   ```

4. GitHub looks whether the commit is on `main`, runs all tests and builds the app. Then it waits for your yes, because
   only then does it get the key. [android/signing.md](android/signing.md#say-yes-to-a-release) says what to look at first.
   After that it signs the app, looks into it and makes a draft.
5. Install the draft's `.apk` file on a phone over the version before it. Save one video.
6. Publish the draft. **"Set as the latest release" stays off.**
7. The website shows the new version a few minutes later. Look at https://grabmux.app/download.

To try the app without a release, use the draft "Test build for Android" on the page of all releases.
Each push to the branch `android` renews it. Its app is called Grabmux Test and is separate from the
real one. Never publish that draft.

## When a published version is faulty

Grabmux never installs an older version over a newer one, so taking a release back does not
repair the PCs that have it.

1. If there is an earlier published release, edit it and turn on "Set as the latest release".
   New users then get that one, and installed copies are no longer offered the faulty one.
2. Correct the fault and publish it with a higher number. Never put other files into a published version: GitHub refuses
   it for [immutable ones](protect-main.md#protect-the-published-versions), and people could not tell what they have.

## The first hour after a theft

If somebody else may have been in the owner's GitHub account, or may have seen the Android key:

1. **Lock them out.** On GitHub, under the settings of your own account: change the password, end all other sessions, and
   delete every access token, SSH key and connected app that you do not need this minute. Make new recovery codes.
2. **Stop releases.** In the repository under **Settings**, **Actions**, **General**, choose **Disable actions**. Delete
   the secrets of the environment `release`.
3. **Look what happened.** The security log of your account, the releases with their dates and files, the tags, the newest
   commits on `main`, and the runs of "Release" and "Android release". Write down what is not yours before you change it.
4. **Take a false version away.** Delete that release and its tag, and turn on "Set as the latest release" for the last
   good Windows version. Compare the installer of that one with `SHA256SUMS.txt`.
5. **Tell people.** [notice.json](#tell-everyone-about-a-problem) reaches both apps and the website. Say which version is
   false, since when, and what to do. Say only what you know.
6. **Then the rest**, the same day: the password of the mail account behind GitHub, and Vercel. If the Android key was
   seen, [its page](android/signing.md#if-something-happens-to-it) says what follows, and
   [the page of the Windows updates](windows-updates.md#if-something-happens-to-a-key) the same for those keys.

## Signing

This is about the certificate that Windows knows. The signature of the updates is in
[windows-updates.md](windows-updates.md).

The installer is not signed, so there is nothing to renew. The owner decided on 2026-12-24 to
leave it so for now (GM-054). Windows therefore warns about it, and the release page explains
the warning. Signing it later needs a new ticket, which also adds the renewal steps here.

SignPath Foundation signs open source projects for free. It answered on 2026-12-24 that it
decides only after an application, and that new or little-known projects are generally not
approved. It looks for:

- Public visibility and users: GitHub stars, forks, contributors, and mentions on other sites.
- Published releases.
- An OSI-approved licence, also for everything inside the signed files.
- Builds on GitHub Actions, AppVeyor or GitLab.

It did not say whether a YouTube downloader can qualify. Its
[terms](https://signpath.org/terms) also ask for a code signing policy on the project's page.

## Look after the website

[website.md](website.md) explains how https://grabmux.app is made, how it goes online and how to go
back to an earlier version.

### Change a text

1. Find the sentence in `website/src/app` or `website/src/content`. Titles and messages of the help
   come from `shared/src/facts/problems/failures.ts`, and what is new comes from the release on GitHub.
2. Change it on a branch of its own, in plain English and true for the newest published version.
   After a change of the privacy, terms or licence page, also change `LEGAL_CHANGED` in
   `website/src/lib/site.ts`. The owner approves these three pages.
3. Run the checks for the website in [AGENTS.md](../AGENTS.md) and push the branch.
4. When "Website checks" is green on GitHub, bring the change to `main`. It goes online only when the owner asks for it,
   see [website.md](website.md#how-it-goes-online).
5. Open the page on https://grabmux.app and read it once.

### After each release

For now, the website is published only [when the owner asks for it](website.md#how-it-goes-online). What follows holds once
the automatic way is switched on again.

"Show the new version on the website" under Actions on GitHub must be green. It is only green when
the download page offers the new version. If it failed, open the project in Vercel, read why the
last build stopped, and run the workflow again by hand.

Then look at the website:

- The download page shows the new version, its date and size. The button downloads the installer,
  and its checksum is the one on the page.
- The release notes page begins with the new version.
- The texts are still true. Compare them with what is new: what Grabmux saves and leaves out, what
  the installer changes on the PC, the names of buttons, and which servers the app contacts.
- With the first version that has "Keep downloads working by itself" (GM-342), change these texts, which the owner has
  approved, and then delete this point:
  - README.md, in place of "installs them when you say so": "installs them when you say so. If you allow it once, Grabmux
    renews yt-dlp and Deno by itself. Before an update of Grabmux it always asks."
  - Download page, Windows, in place of "The same goes for its download engine.": "Its download engine is renewed when you say
    so, or by itself if you switch that on." Android gets the same sentence at the end of its updates.
  - Privacy page, in place of "Looks for a new yt-dlp or Deno, at each start": "Looks for a new yt-dlp or Deno, at each
    start. If you switched on that they renew themselves, also once a day".
- With the first version that shows subtitles while watching and goes on where a video was stopped (GM-341), change these, and
  then delete this point:
  - Privacy page, in the list of what stays on the device: "for a long video or recording, the place where you stopped".
  - Help page: subtitles while watching are under Options, and a video of 10 minutes or more goes on where it was stopped.
  - Release notes: both functions, by their names in `functions-after.ts`.
- With the first version that searches in what is said (GM-331), change these, and then delete this point:
  - Privacy page, in the list of what stays on the device: "the text of saved videos that have subtitles, unless you switch that
    off". In the list of what is contacted: "Asks the site for the subtitles of a video that you save, once, to keep its text".
  - Help page: words that are said are found with the field for links, and `grabmux --find "words"` does it in a terminal.
  - Release notes: "Search what is said".
  - The words below a video come with the same version (GM-580). Privacy page, in the list of what stays on the device: "the words
    below saved videos, unless you switch that off". With what is sent between the devices: "the words below the video go with it".
    Help page: Read the text shows them, a link in them opens after a question, and the field for links and `--find` find them.
    Release notes: "Read the text" and "Search what is said" are for these words too.
- With the first version in which AI apps can search and look into saved videos (GM-333), change these, and then delete this point:
  - Privacy page, with what is said about AI apps: "If you allow it with a second switch, an AI app can search your saved videos and
    see single pictures of them. What it finds goes to the AI app and to the company behind it."
  - Privacy page, in the list of what stays on the device: "the last 20 things that AI apps did".
  - Help page: the setup file for Claude Desktop, the lines for Claude Code, Cursor and VS Code, and `grabmux --file links.txt`.
  - Release notes: "AI apps" and "Terminal", by their names in `functions-after.ts`.
- The pictures still look like the app. New ones go into `docs/design/new`. The website and README.md
  show them.

### The number of downloads

GitHub counts the downloads of each file, but only as a running total. Every Monday the workflow "Count the
downloads" writes the totals into the branch
[downloads](https://github.com/sharjeelfaiq/grabmux/tree/downloads): for each version, for Windows and
Android, and what is new since the last time. To count at once, start the workflow by hand.

- If it fails, GitHub sends you an email, and that week is missing in the record. Start it by hand. It never
  writes zero for a number that it did not get.
- The home page and the README show the total from 1,000 downloads on. The limit is `SHOWN_FROM` in
  `website/src/lib/downloads.ts`. The README shows a picture that the workflow draws, which is empty until then.
- The number is taken when the website is built. `needs-build.ts` has it built again when the number is a
  week old.
- Say "downloads" and never "users". Updates and repeated downloads count too, and so do the tests on GitHub
  that install a published version.

### Update its packages

Every three months, together with those of the app. In `website/`:

1. `npm outdated` lists what is new, and `npm update` installs the small updates.
2. Read the notes of a new main version first, and update one package at a time. Next.js is the one
   that changes how the pages are made.
3. `npm audit` lists known faults. The finished website has no scripts and no server, so most of
   them concern only the computer that builds it.
4. Push a branch and wait for "Website checks", as for a text.

### Renew the domain

The registry's public record says that `grabmux.app` was registered on 2026-12-24 and ends on
2027-12-24, if it is not renewed. In Vercel, open Domains and check before December each year that
automatic renewal is on and that the way of paying still works. Without the domain the website, and
the links to it in the app, stop working. Somebody else could then register the name and offer a
false installer.

### Search engines

Once, the owner adds `grabmux.app` to [Google Search Console](https://search.google.com/search-console)
(done on 2026-12-26) and [Bing Webmaster Tools](https://www.bing.com/webmasters), and gives both the
address https://grabmux.app/sitemap.xml (open, GM-088).

After that, look there once a month: at the pages that were left out, and in Google's
[Security issues](https://support.google.com/webmasters/answer/9044101) report.

If pages disappear from search or from AI answers, look first at what may keep their robots out:

- https://grabmux.app/robots.txt lets everybody in.
- In Vercel, the project has no firewall rules and no "Attack Mode". Looked at on 2026-12-27 with
  `vercel api /v1/security/firewall/config/active` (GM-411). A rule against bots or AI bots there would
  keep search out too.

## When a browser or search engine warns

First find out whether the warning is right. Do not tell people to ignore it.

1. Write down what it says, in which program, on what day, and for which file or page.
2. Download the installer from the website and compare its checksum with `SHA256SUMS.txt` of the
   release. Look at the last changes on `main`, and at the last deployments in Vercel.
3. If something was changed that you did not change, it is serious. On GitHub, take the release
   back. In Vercel, go back to an earlier website. Change the passwords of both accounts, look for
   unknown sign-ins and keys, and say openly in the release notes what happened.
4. If everything is as it should be, ask for a new check:
   - **Google Search and Chrome:** Search Console, Security issues, then "Request review". Say what
     Grabmux is, where its source code is, and what you checked.
   - **Microsoft Defender and SmartScreen:** send the installer on
     [Microsoft's page for files](https://www.microsoft.com/en-us/wdsi/filesubmission) as a software
     developer, and say that it is detected wrongly.
   - **Another antivirus program:** its maker has a similar page for wrong detections.
5. "Windows protected your PC" alone is no such report. It appears because the installer is not
   signed, and the download page explains it. See [Signing](#signing).

## When someone complains about copyright

A complaint can arrive as an issue, by mail, or through GitHub, Vercel or the registrar.

1. Keep the whole message, with its date, sender and attachments. If it is an issue, also save a
   copy of the page.
2. Change nothing in a hurry. Do not delete the issue, the code, a release or a page, and do not
   argue or admit anything. Your answer is only that you received it and will look into it.
3. Send it to the lawyer the same day, with every date by which someone wants an answer. A host may
   act by itself when its date passes, so say so to the lawyer.
4. Do what the lawyer says, and write down what was changed and when.
