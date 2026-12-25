# Where things are in the code

A short overview for new contributors. The folders at the top are explained in
[AGENTS.md](../AGENTS.md), together with the limits that `npm run check-code` in `shared/` checks.

Paste a link, and this happens. The screen asks a store in `shared/src/ui/`. The store calls
`grabmux`, whose functions are in `shared/src/client.ts`. That sends a message to `Backend`, on
Windows through Electron and on Android directly. `Backend` hands the message to the part that does
the work, and the part starts yt-dlp or FFmpeg through `@platform/run-program`.

## Behind the screens: `shared/src/backend/`

| Place                                                                            | Its one job                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend.ts`                                                                     | Joins the parts and names the part that answers each message. No other logic                                                                                                                                                                  |
| `options.ts`                                                                     | What each app gives to the backend, like its folder picker                                                                                                                                                                                    |
| `answer-request.ts`                                                              | Refuses messages with a wrong form                                                                                                                                                                                                            |
| `reading/`                                                                       | Reads the details of a video: one at a time for the page, more for the queue. `read-link.ts` adds the sign-in. `video-lists.ts` reads which videos a playlist has                                                                             |
| `downloads/downloads.ts`                                                         | Runs one download at a time, and stops it                                                                                                                                                                                                     |
| `downloads/prepare-job.ts`, `run-job.ts`, `end-of-job.ts`                        | Before a download: folder and room. During: progress. After: history, partial files, reason of a failure                                                                                                                                      |
| `downloads/unfinished-files.ts`                                                  | Lists and deletes partial files                                                                                                                                                                                                               |
| `queue/video-queue.ts`                                                           | Answers what the page asks about the queue                                                                                                                                                                                                    |
| `queue/download-queue.ts`, `queue/next-item.ts`                                  | Runs the queue in order, and decides which video is next                                                                                                                                                                                      |
| `queue/queued-download.ts`, `queue/queued-details.ts`                            | Reads and downloads the video whose turn it is, with what was read before                                                                                                                                                                     |
| `video/`                                                                         | What yt-dlp and FFmpeg do. `download-video.ts` is the order of the steps, `finish-video.ts` those after yt-dlp, `convert-sound.ts` the MP3, `file-details.ts` title and channel in the file, `chapters.ts` its chapters, `cover.ts` its cover |
| `saved-videos.ts`, `failed-videos.ts`, `user-settings.ts`, `about.ts`, `logs.ts` | History with pictures and failed downloads, settings with the save folder and copied links, licences, logs and the names of failures                                                                                                          |
| `connection.ts`, `stay-awake.ts`                                                 | Whether downloads have to wait because the connection can cost data, and how long the system must not sleep                                                                                                                                   |
| `session/`                                                                       | The optional sign-in                                                                                                                                                                                                                          |
| `engines/`, `app-updates.ts`                                                     | Versions of yt-dlp and of Grabmux itself                                                                                                                                                                                                      |
| `database/`                                                                      | What is kept after closing. `migrations.ts` changes the tables                                                                                                                                                                                |

The parts get what they need when they are made. Only `Backend` knows all of them.

## Between the screens and the backend

- `shared/src/messages/` has the form of every message, one file for each subject. `api.ts` joins
  them, and `client.ts` gives each message a function.
- `shared/src/ui/` has everything about the screens that is not drawing: the stores, the texts and
  the choices. A name that starts with `use` is for a component. A name that starts with `create`
  makes a store for one opened page, so that each opening starts fresh.
- `desktop/src/renderer/src/` and `mobile/src/` have the pages and components of each app. They draw,
  and leave the rest to the stores.

## Where something new belongs

| New                                         | Where                                                                                                                                                                                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Site                                        | Which links it has: `shared/src/video-link.ts`. What it says about a video: `backend/video/read-details.ts`. A sign-in of its own: `backend/session/` and `backend/reading/read-link.ts`                                                                                 |
| Step after the download                     | A function in `backend/video/finish-video.ts`, or a file beside it, that gets a `MergedVideo`. `download-video.ts` calls it. A step that the user sees also needs a name in `messages/downloads.ts` and `ui/progress-text.ts`                                            |
| Reason to wait or another order             | `backend/queue/next-item.ts`. What ends the waiting calls `DownloadQueue`                                                                                                                                                                                                |
| Setting                                     | `messages/settings.ts`, its default in `backend/database/settings.ts`, its choices in `ui/settings-choices.ts`, and a row in the group of Settings where it belongs, in `components/settings/` of both apps. If it changes something at once: `backend/user-settings.ts` |
| Choice for one video                        | `messages/downloads.ts`, `ui/choices.ts`, and a line in "More choices" of both apps, which `components/choice-panel.tsx` shows. What a site does not offer is not shown                                                                                                  |
| Message                                     | A file in `messages/`, a function in `client.ts` and `GrabmuxApi`, and one line in `backend.ts`                                                                                                                                                                          |
| Something that a system does in its own way | `shared/platform/` describes it, and both apps have their own                                                                                                                                                                                                            |
