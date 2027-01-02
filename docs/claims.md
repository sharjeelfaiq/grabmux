# What the website says, and where it comes from

For GM-397, GM-402 and GM-415. All texts of https://grabmux.app were compared on 2026-12-27 with the code of
the published versions, the tags `1.6.0` and `android-1.0.0`, and not with the newest code. To be done
again when a new version is published: names in quotes and numbers can differ between the two apps then.

## About Grabmux

"Same" means that it holds for both apps. All 36 messages of the help have the words of 1.6.0, letter by
letter. Of the 45 names in quotes, 6 belong to Windows itself, one is a button of the website, and all
others are in the app for Windows.

| Statement                                                 | Page                             | Windows 1.6.0                                         | Android 1.0.0                                       |
| --------------------------------------------------------- | -------------------------------- | ----------------------------------------------------- | --------------------------------------------------- |
| Up to 100 links at once                                   | `/`, `/help`                     | `MAX_LINKS` in `shared/src/facts/sites/video-link.ts` | Same                                                |
| Waits for up to 10 planned streams                        | `/help`                          | `MAX_PLANNED` in `shared/src/facts/live/planned.ts`   | Not there. The page says so                         |
| Tries three more times after a lost connection            | `/help/network`                  | `RETRIES` in `fetch-streams.ts`                       | Same                                                |
| Checks the file for picture, sound and length             | `/`                              | `check-file.ts`                                       | Same                                                |
| Converts nothing unless MP3 or an exact cut is chosen     | `/`, `/help`                     | `convert-sound.ts`, `cut-parts.ts`                    | Only MP3                                            |
| Looks at the clipboard every second, if the user wants it | `/privacy`                       | `LOOK_EVERY_MS` in `copied-links.ts`                  | Only when the app is opened                         |
| Sends SponsorBlock four characters of a code              | `/privacy`                       | `sponsor-block.ts`                                    | Not there. The page says "in versions that"         |
| Servers that the app contacts                             | `/privacy`                       | All addresses in the code are on the page             | Same                                                |
| Needs no administrator, for one user only                 | `/download`                      | `perMachine: false` in `electron-builder.yml`         | Does not apply                                      |
| Removing it asks about settings, history and sign-ins     | `/download`                      | `desktop/build/installer.nsh`                         | Android deletes them                                |
| Keeps the PC awake, goes on behind other apps             | `/`                              | `keep-awake.ts`                                       | `WorkService.kt`                                    |
| Files go to Downloads, on a phone to its folder Grabmux   | `/`, `/help`                     | Same                                                  | `mobile/src/platform/saving.ts`                     |
| 64-bit Windows 11, or Android 10 and newer with 64 bits   | `/`, `/download`                 | `electron-builder.yml`                                | `minSdkVersion` 29, `arm64-v8a`                     |
| 17 sites and what works there, 18 with the next version   | `/`, `/sites`                    | `shared/src/facts/sites/site-list.ts`                 | 4 sites, no lists or live streams. The page says so |
| Playlists, parts, live streams                            | `/`, `/help`                     | Yes                                                   | Not there. "For now, only on Windows"               |
| Reminds some hours after a bot check                      | `/help/bot-check`                | `reminders.ts`                                        | Not there. Corrected, see below                     |
| "Only one real phone so far", "tested before 1.6.0"       | `/`, `/download`, `/reliability` | [reliability.md](reliability.md)                      | [android/progress.md](android/progress.md)          |

Corrected on 2026-12-27:

- Five messages named YouTube where only another site or any website can be meant, for example "Grabmux
  does not save from YouTube". They name the right one now, as the app does.
- "Keep it and remind me later" and recording are not in Android 1.0.0. The two pages say so until the next
  version for Android is published.

Left as it is: the message "could not be reached" mentions the proxy in Settings. That is the text of the
app for Windows, and Android 1.0.0 has no such setting.

Added on 2026-12-31 (GM-586), and not on the website yet: "Grabmux sends nothing about how you use it unless you say yes."
`README.md` and the texts in `docs/launch/` say it. Nothing in the code of both tags sends such a thing.
`desktop/tests/unit/source-safety.test.ts` and `mobile/tests/unit/rules.test.ts` list the web addresses in the code and fail when another one is added.

Added on 2027-01-02 (GM-587): the sentence above stays true with the steps that a yes allows. The code sends none without a key and
a yes, and no published version has a key. The privacy page has to name PostHog before the first version with a key is published.
`shared/tests/usage/steps.test.ts` fails when there is a key and the page does not name all steps.

## About others

| Statement                                                         | Page                       | First source                                                                                                          | On the page                    |
| ----------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| YouTube's terms generally prohibit downloading without permission | `/`, `/download`, `/terms` | [YouTube](https://www.youtube.com/t/terms)                                                                            | Link on `/terms`               |
| YouTube is a trademark of Google LLC                              | `/terms`                   | [Google](https://about.google/brand-resource-center/trademark-list/)                                                  | Known to everybody             |
| Windows warns about programs without a signature                  | `/download`                | [Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)                 | The reader sees it             |
| Smart App Control may block the installer, without an exception   | `/download`                | [Microsoft](https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003) | Link                           |
| Google Play Protect may warn                                      | `/download`                | [Google](https://support.google.com/googleplay/answer/2812853)                                                        | The reader sees it             |
| Android 15 and newer allow about 6 hours a day                    | `/`, `/help`               | [Android](https://developer.android.com/develop/background-work/services/fgs/timeout): 6 hours in 24 hours            | Link on `/help`                |
| Automatic subtitles come from speech recognition, with mistakes   | `/help`                    | [YouTube](https://support.google.com/youtube/answer/6373554)                                                          | Known to those who use them    |
| Some videos have a free licence, which asks to name the maker     | `/help`                    | [YouTube](https://support.google.com/youtube/answer/2797468)                                                          | The video names its licence    |
| yt-dlp needs Deno for YouTube                                     | `/licences`                | [yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/EJS)                                                                   | Links to both projects         |
| YouTube may ban an account that is used this way                  | `/help/bot-check`          | [yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/Extractors): "you run the risk of it being banned"                     | No link: it shows how to do it |
| YouTube may ask for proof that you are not a bot                  | several                    | Our own tests, see [reliability.md](reliability.md)                                                                   | Link to our explanation        |
| Which site asks for a sign-in, and what it keeps from guests      | `/sites`                   | Our own tries, see [sites.md](sites.md)                                                                               | The day of the last try        |
| Instagram stories end after a day                                 | `/help/story`              | Not checked: its help page cannot be read by a program, and a real story was not tried yet (GM-324)                   | None yet                       |
| Vercel receives the IP address and works out city and country     | `/privacy`                 | [Vercel](https://vercel.com/legal/privacy-notice)                                                                     | Link                           |
| GitHub receives the IP address                                    | `/privacy`                 | [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)                    | Link                           |
| Tally is in Belgium, stores in Europe, 90 days in its backups     | `/privacy`, the help       | [Tally](https://tally.so/help/gdpr)                                                                                   | Link on `/privacy`             |
| Licences of yt-dlp, Deno, Python, QuickJS and FFmpeg              | `/licences`                | `desktop/engines.json`, `mobile/engines.json`                                                                         | Links to the projects          |

## Numbers

| Number                                          | Where it comes from                                         | How it stays right                                           |
| ----------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------ |
| Versions, days, sizes, checksums                | GitHub, asked by each build                                 | By itself                                                    |
| 17 sites (18 next), "13 more", "the first four" | `shared/src/facts/sites/site-list.ts`                       | Counted by the build                                         |
| Day of the last try of each site                | `shared/src/facts/sites/site-list.ts`                       | Changed with each try, and shown with its day                |
| 50 of 50 videos, 4 with a lower resolution      | `website/src/content/reliability.json`, written by the test | Shown with day, version and connection, marked after 60 days |
| Downloads, only from 1,000 on                   | GitHub, asked by each build. Not shown yet                  | By itself                                                    |
| 100 links, 10 streams, 3 attempts               | The code, see above                                         | By hand, with each version                                   |
| 6 hours, 90 days                                | The sources above                                           | By hand, once a year                                         |
| 12 months until reports are deleted             | A promise of the owner, see [reports.md](reports.md)        | The owner deletes them                                       |
| 42 and 63 percent in the pictures               | The real apps with sample data                              | With the next pictures                                       |

No number on the website is without a source.

## Pictures

Read without its pictures, the start page still says what they show (GM-410): the three steps with what one
sees in each, the qualities with their size, the percentage, speed and time left, and what is chosen at
first. The picture of a shared link has no words.
