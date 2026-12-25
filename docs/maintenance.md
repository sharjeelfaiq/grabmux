# Maintenance guide

How to keep Grabmux working after its release. The commands run in the project folder, in
PowerShell. They need the setup in the [README](../README.md) and GitHub's `gh` program,
signed in as the owner.

| When                                    | Do this                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Downloads stop working                  | [Fix broken downloads](#when-youtube-breaks-downloads)                                                            |
| Every three months, or before a release | [Update the programs](#update-yt-dlp-deno-and-ffmpeg) and [the packages](#update-electron-and-the-other-packages) |
| Something is ready for users            | [Make a release](#make-a-release)                                                                                 |
| A published version has a serious fault | [Replace it](#when-a-published-version-is-faulty)                                                                 |
| The website is wrong or out of date     | [Look after the website](#look-after-the-website)                                                                 |
| Someone complains or warns about it     | [Warnings](#when-a-browser-or-search-engine-warns) and [complaints](#when-someone-complains-about-copyright)      |

## When YouTube breaks downloads

Usually yt-dlp needs an update, and Grabmux itself does not. Users get that update inside
the app, without a new version of Grabmux.

1. In Grabmux, open Settings, choose "Check now" and then "Install update" if there is one.
   Try the video again.
2. If it still fails, look at the title of the message:

   | Message                                        | Meaning and next step                                                                       |
   | ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
   | Grabmux could not read this video              | YouTube probably changed something. Continue with step 3                                    |
   | YouTube asked for proof that you are not a bot | This depends on the connection. Grabmux cannot prevent it, and no release may promise a fix |
   | YouTube is limiting your connection            | Wait an hour                                                                                |
   | YouTube refused to send the video              | Read the video again. If every video does this, continue with step 3                        |
   | Part of Grabmux is missing or damaged          | Antivirus software may have removed a file. Install Grabmux again                           |
   | Something went wrong                           | Grabmux does not know this error. Choose "Open log" and continue with step 3                |

3. Search [yt-dlp's issues](https://github.com/yt-dlp/yt-dlp/issues) for the error in the log.
   - If others have it too, wait for yt-dlp's next stable release. Grabmux offers it by
     itself. It never installs yt-dlp's nightly versions.
   - If a new yt-dlp made it worse, users can go back with "Use version ..." in Settings.
   - If only Grabmux has it, the fault is in Grabmux. Fix it and make a release.
4. If yt-dlp has a new error text, add it to `tests/samples/errors.json` and to
   `src/main/video/classify-failure.ts`, so that users see the right message.

Never put a log with a cookie or a stream address in a public issue.

## Update yt-dlp, Deno and FFmpeg

`engines.json` names the versions that come with the installer. Updating them helps people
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

2. In `engines.json`, change `version`, `url`, `sha256` (without `sha256:`), `source` and the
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

### FFmpeg

Take it only from [BtbN's builds](https://github.com/BtbN/FFmpeg-Builds/releases).

- Use the last build of a month. BtbN keeps those for two years and deletes daily builds
  after about two weeks. When a build is deleted, `npm run engines` and every release fail.
  The present one is from 2026-11-30, so replace it before November 2028.
- Choose the file that ends in `win64-lgpl-shared-<version>.zip`, with a version number at
  the end. Never use a file with `gpl` but not `lgpl` in its name. The scripts refuse it.
- Change `folder` to the name of the zip file without `.zip`. The numbers in the `.dll` names
  in `files` change with a new main version of FFmpeg.
- `source` needs the full commit. The letters after `-g` in the version are its beginning:

  ```
  gh api repos/FFmpeg/FFmpeg/commits/<letters after -g> --jq .sha
  ```

- `buildScripts` uses the same `autobuild-...` name as `url`.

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

## Run the 50-video test

Run it before a release that changes how videos are read, downloaded or joined. It uses real
videos, so it runs only on the owner's PC and never automatically.
[reliability.md](reliability.md) has the steps, the list and the last result.

- Delete `.dev/reliability.json` first, or finished videos are skipped.
- An old sign-in in `.dev/youtube-cookies.txt` stops working after a while. Export a new file
  from a spare account, or delete it to test without a sign-in.
- If a video was removed from YouTube, replace it in the list with a similar one that you may
  download.
- Write the new result and date in `reliability.md`.

## Make a release

1. Choose the number. A fix changes the last part (1.3.1), a new feature the middle part
   (1.4.0). A number that was published is never used again.
2. Set it: `npm version 1.4.0 --no-git-tag-version`.
3. Update `.github/release-notes.md`. It becomes the text of the release page.
4. Run every check in rule 16 of `AGENTS.md`, commit, and push `main`.
5. Tag that commit:

   ```
   git tag -a 1.4.0 -m "Grabmux 1.4.0"
   git push origin 1.4.0
   ```

   GitHub now runs every test, builds the installer and makes a draft release. Follow it with
   `gh run watch`. If it fails, nothing is published. Correct the fault, delete the tag with
   `git push --delete origin 1.4.0` and `git tag -d 1.4.0`, and tag again.

6. Download the installer from the draft, compare its checksum with `SHA256SUMS.txt`, install
   it and save one video.
7. On the draft's page, choose "Publish release" with "Set as the latest release" on.
   Installed copies offer the new version the next time they start.
8. Open Grabmux in the version before it, and check in Settings that it finds the new one.
9. Check the website, as described [below](#after-each-release).

Never change or delete the files of a published release. Installed copies need `latest.yml`
and the installer, and the licences require the source files to stay there.

## When a published version is faulty

Grabmux never installs an older version over a newer one, so taking a release back does not
repair the PCs that have it.

1. If there is an earlier published release, edit it and turn on "Set as the latest release".
   New users then get that one, and installed copies are no longer offered the faulty one.
2. Correct the fault and publish it with a higher number.

## Signing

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
   come from `src/shared/failures.ts`, and what is new comes from the release on GitHub.
2. Change it on a branch of its own, in plain English and true for the newest published version.
   After a change of the privacy, terms or licence page, also change `LEGAL_CHANGED` in
   `website/src/lib/site.ts`. The owner approves these three pages.
3. Run the checks for the website in [AGENTS.md](../AGENTS.md) and push the branch.
4. When "Website checks" is green on GitHub, bring the change to `main`. Vercel then puts it online.
5. Open the page on https://grabmux.app and read it once.

### After each release

"Show the new version on the website" under Actions on GitHub must be green. It is only green when
the download page offers the new version. If it failed, open the project in Vercel, read why the
last build stopped, and run the workflow again by hand.

Then look at the website:

- The download page shows the new version, its date and size. The button downloads the installer,
  and its checksum is the one on the page.
- The release notes page begins with the new version.
- The texts are still true. Compare them with what is new: what Grabmux saves and leaves out, what
  the installer changes on the PC, the names of buttons, and which servers the app contacts.
- The pictures still look like the app. New ones go into `docs/design/pictures`.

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
and [Bing Webmaster Tools](https://www.bing.com/webmasters), and gives both the address
https://grabmux.app/sitemap.xml. Not done yet on 2026-12-25.

After that, look there once a month: at the pages that were left out, and in Google's
[Security issues](https://support.google.com/webmasters/answer/9044101) report.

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
