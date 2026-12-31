# Where things are in the code

For everybody who wants to change something. It takes five minutes to read. The rules and the limits, which
`npm run check-code` in `shared/` checks, are in [AGENTS.md](../AGENTS.md).

## The map

One function of Grabmux, like the queue, is called a feature. Its folder has the same name everywhere:

| Place                                                        | What is in it                                                                                                                             |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `desktop/src/renderer/src/features/`, `mobile/src/features/` | What Windows and Android draw. A part that does the same in both has the same file name                                                   |
| `shared/src/ui/`                                             | Stores, texts and choices for the screens of both apps. `use...` is for a component, `create...` makes a store for one opened page        |
| `shared/src/messages/`, `shared/src/client.ts`               | The form of the messages between the screens and the backend, one file for each subject. `client.ts` has a function for each              |
| `shared/src/backend/`                                        | The work behind the screens. `backend.ts` joins the parts and names the part that answers a message. `options.ts` is what an app gives it |
| `shared/src/facts/`                                          | What both sides and the website know: links of a site, names of qualities, limits, texts of failures                                      |
| `desktop/src/main/`                                          | What only Windows does, by feature too. `index.ts` puts it together                                                                       |

These are not features:

- `common/` has small helpers that at least three features use.
- `ui/` of each app has plain building blocks that know nothing of a feature, like a button.
- `pages/` of each app puts the parts of features together. It stays a small file.
- `shared/platform/` describes what each system does in its own way, like starting a program. Each app has its own
  `platform/`, and `@platform/...` leads there.
- `database/` is what is kept after closing. `migrations.ts` changes the tables.
- `mobile/src/backend/` and `mobile/modules/` are Android's side: the start of the backend, and the code in Kotlin.

## The features

A feature without code in one of the places has no folder there. The tests in `shared/tests/`, `desktop/tests/unit/` and
`mobile/tests/unit/` have the same folders. The last two columns name the tests in the real window
(`desktop/tests/window/`) and on virtual phones (`mobile/scripts/emulator/`).

| Folder      | What belongs in it                                                                    | What does not, and where it is                       | Window                                 | Phones                    |
| ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------- | ------------------------- |
| `video`     | Reading one video and choosing how it is saved: quality, type, presets, extra files   | Cutting it (parts), what its file looks like (files) | quality, extras, presets, more-choices | function                  |
| `files`     | What the saved file is: name, folder, sound format, cover, chapters and details in it | Which files were saved (saved)                       | names, music                           | name, function, list      |
| `parts`     | A part of a video, splitting it into several files, sponsor parts                     | The chapters inside a file (files)                   | parts, split, sponsors, clips          | -                         |
| `downloads` | What is being saved now: the steps with yt-dlp and FFmpeg, progress, unfinished files | What waits (queue), streams (live)                   | download, resume, full-run             | app, function, connection |
| `queue`     | What waits: order, groups, start at a time, pause, undo                               | Lists that are followed (lists)                      | queue, schedule                        | function, motion          |
| `live`      | Streams that are still running or planned: record them or wait for them               | Videos that are finished (downloads)                 | live, planned, streams                 | -                         |
| `saved`     | What was saved before: the page Saved, collections, search in it, links as a file     | Playing it (watch, listen)                           | history, collections, favourites       | watch, name               |
| `watch`     | Watching saved videos and photos on the whole screen                                  | Only hearing them (listen)                           | watch, shuffle                         | watch                     |
| `listen`    | Hearing saved files, also with the screen off                                         | The short sounds of Grabmux itself (app)             | listen                                 | listen                    |
| `lists`     | Playlists, channels and profiles, and following them                                  | A few links that the user pasted (sites)             | playlists, channels, kept-lists        | list                      |
| `search`    | Searching for videos on YouTube                                                       | Searching in what was saved (saved)                  | search                                 | -                         |
| `sites`     | Which sites and links Grabmux knows, pasted links, how each site is read              | Signing in there (sign-in)                           | video-sites, post-sites, link          | function                  |
| `sign-in`   | The optional sign-in for a site, and the bot check that can lead to it                | Everything else about a site (sites)                 | sign-in, bot-check                     | -                         |
| `text`      | Subtitles, and reading the text of a video                                            | Sound in another language (video)                    | subtitles, video-text                  | function, watch           |
| `send`      | Sending saved videos between the phone and the PC                                     | Sharing with another app (saved)                     | send                                   | send                      |
| `statuses`  | WhatsApp statuses. Only on Android, because WhatsApp on a PC keeps them locked        | Watching one that is open (watch)                    | -                                      | status                    |
| `settings`  | The page Settings with its groups, moving to another device, and backups              | A choice for one video only (video)                  | settings, backup, apps                 | app, function             |
| `internet`  | How Grabmux goes online: proxy, connections that cost data, lost internet             | Links and sites (sites)                              | proxy, metered, lost-internet          | connection                |
| `engines`   | The programs inside Grabmux, like yt-dlp: versions, updates, own additions, self-test | New versions of Grabmux itself (app)                 | engine-update                          | connection                |
| `problems`  | What went wrong: failures, crashes, damaged data, outages, logs, reports              | Downloads that wait on purpose (queue)               | crash, damaged, cut-off, outage        | app, connection, update   |
| `app`       | Grabmux as a whole: start, navigation, notifications, sounds, its updates, licences   | Anything that belongs to one feature only            | app, shell, app-update, notifications  | app, update, shortcut     |
| `guide`     | What Grabmux can do: the list of its functions, the hints, and what is new            | The names of the functions (app), the website (help) | guide                                  | -                         |
| `window`    | The window itself on Windows: size, closing, the small icon, its limits for safety    | What it shows (app)                                  | hidden                                 | -                         |
| `outside`   | What the terminal and AI apps have in common on Windows. [ai-apps.md](ai-apps.md)     | Links from other programs (sites)                    | command, open-link                     | -                         |
| `terminal`  | The command `grabmux` on Windows. [terminal.md](terminal.md)                          | What AI apps say the same way (outside)              | terminal                               | -                         |
| `ai`        | The tools for AI apps on Windows. [ai-apps.md](ai-apps.md)                            | What the terminal says the same way (outside)        | ai-answers                             | -                         |

### What a feature may use of another one

`npm run check-code` in `shared/` watches this. [shared/scripts/features.ts](../shared/scripts/features.ts) is the file to look into when it
complains.

- It lists the files of each feature that others may import. Take one of them. If none does what you need, add yours to the list.
- It lists the few features that need each other, each with the reason. Two others may not. Often the shared piece belongs in
  `common/`, or the file that needs both is a page.
- What stands beside the folders, like `home.ts` in `shared/src/ui/` and everything in `pages/`, puts features together and may
  use all of them. `common/` and `ui/` may use none, only what is in `facts/`.
- A new feature needs a line in the table above.

## One example through all folders

Somebody marks a saved video as a favourite.

1. The heart is in `features/saved/favourite.tsx` of each app. It calls `turnFavourite` in `shared/src/ui/saved/favourites.ts`.
2. The store beside it, `collection-store.ts`, shows the change at once and calls `grabmux.changeCollections`.
3. `shared/src/client.ts` sends that as the message `collections:change`. Its form is in `shared/src/messages/collections.ts`.
   On Windows it goes through Electron, on Android directly.
4. `shared/src/backend/answer-request.ts` refuses a wrong form. `backend.ts`, or a class that it is made of like
   `app-requests.ts`, hands the message to the part that does the work.
5. `shared/src/backend/database/collections.ts` writes it into the row of the video.
6. The tests are in `desktop/tests/unit/saved/collections.test.ts`, `mobile/tests/unit/saved/favourites.test.tsx`,
   `desktop/tests/window/favourites.spec.ts` and `mobile/scripts/emulator/watch-tests.mjs`.

## Where something new belongs

| New                                         | Where                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site                                        | Its links: `facts/sites/video-link.ts`. What it says about a video: `backend/video/read-details.ts`. A sign-in of its own: `backend/sign-in/` and `backend/video/read-link.ts`. A site without all this is one that nobody tested: `backend/sites/untested-page.ts`                                               |
| Step after the download                     | A function in `backend/downloads/finish-video.ts`, or a file for it in the folder of its feature. `backend/downloads/download-video.ts` calls it. A step that the user sees also needs a name in `messages/downloads.ts` and `ui/downloads/progress-text.ts`                                                      |
| Reason to wait, or another order            | A reason to wait: `backend/queue/next-item.ts`. The order: `position` in `backend/queue/queue-store.ts`, which `new-order.ts` beside it changes. `DownloadQueue` calls both                                                                                                                                       |
| Setting                                     | `messages/settings.ts`, its default in `backend/database/settings.ts`, its choices in `ui/settings/settings-choices.ts`, and a row in its group in `features/settings/` of both apps. If it changes something at once: `backend/settings/user-settings.ts`                                                        |
| Choice for one video                        | `messages/downloads.ts`, `ui/video/choices.ts`, and a line behind "Options" in both apps, which `features/video/choice-panel.tsx` shows. What a site does not offer is not shown. If other videos can have it too, `ui/video/preset-choices.ts` puts it into a preset                                             |
| Message                                     | A file in `messages/`, a function in `client.ts` and in `GrabmuxApi` (`shared/src/api.ts`, for saved videos `saved-api.ts`, for texts `text-api.ts`), and its answer in `backend.ts`, `app-requests.ts` or `backend/queue/queue-requests.ts`. `desktop/tests/window/app.spec.ts` lists the names of all functions |
| Something that a system does in its own way | `shared/platform/` describes it, and both apps have their own                                                                                                                                                                                                                                                     |

[in-step.md](in-step.md) says which function is in which app, in the terminal, for AI apps and on the website, and a test reads
it. A new function needs a line there, and an entry in `shared/src/facts/app/functions.ts` with its name, one sentence and its
place in each app (GM-336). Both apps take their names from that list, and a test fails without the entry.

## What is not easy to see

- **Listening:** `shared/src/ui/listen/listen-store.ts` decides what is heard. The players only do what it says:
  `features/listen/sound-output.ts` of each app, and `Listening.kt` with `ListenService.kt`. The phone's player goes on to the
  next one by itself, because the page sleeps while the screen is off.
- **Sounds:** `shared/src/facts/app/sounds.ts` says which moment has which sound, and `shared/src/backend/app/teller.ts` whether a
  message is heard. `shared/src/ui/settings/sound-choice.ts` is the list in Settings, and `@platform/sounds` what the
  device has. On Android a sound belongs to a category of notifications, which `Sounds.kt` makes anew for each choice. [design/README.md](design/README.md#sound) has the reasons.
- **Sending:** `wire.ts` in `shared/src/backend/send/` is all that two devices can say to each other. `listening-side.ts`
  answers, like the PC, and `calling-side.ts` asks, like the phone. `door-answers.ts` has the rules for whoever comes to the
  door. The network itself is in `desktop/src/main/send/` and `Sending.kt`. [security.md](security.md) says what
  stops strangers. `mobile/scripts/emulator/pc.mjs` is a PC without a window for the tests.
- **Backups:** `shared/src/backend/settings/backup-work.ts` runs one backup or restore at a time. `folder-backup.ts` copies into the
  folder, `restore-plan.ts` compares a backup with this device, and `restore-run.ts` brings the files. `backup` in
  `shared/src/backend/options.ts` is what a system has to do for it. For Windows that is `desktop/src/main/settings/`, and for a
  restore on the phone `mobile/src/backend/picked-backup.ts`. The phone backs up in another way: `hand-over.ts` beside it hands groups of
  files to another app, `hand-over-groups.ts` decides which, and `Backup.kt` does what only Android can.
- **Google Drive on Windows:** `desktop/src/main/platform/drive.ts` knows whether a folder is in Drive, and `workBase` in `saving.ts`
  then puts all unfinished files into the data folder. `copy-in.ts` brings a finished file to another drive. In a copy for developers
  Drive is found only through `GRABMUX_TEST_DRIVE`, so no test looks at a real one: `{"virtual": "<folder>"}` stands in for the letter
  of Drive, `{"folder": "<folder>"}` for a folder that Drive copies. `npm run try-drive -- <folder>` asks a real one how it behaves.
- **The icon of the phone:** `mobile/src/features/app/shortcuts.ts` gives Android the words of its menu, and `Shortcuts.kt` has the
  drawings.
- **After a crash:** `shared/src/backend/queue/cut-off.ts` and `shared/src/backend/downloads/placed.ts` know what Grabmux was doing.
  `shared/src/backend/database/open-safely.ts` checks the database at each start.
- **Programs that hang:** `shared/src/backend/common/run-watched.ts` ends yt-dlp or FFmpeg and tries once more.
