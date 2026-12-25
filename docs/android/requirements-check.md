# Requirements check of the Android app

Checked on 2026-12-25 for GM-129. Each function of [requirements.md](requirements.md) with its code and
tests. The code behind the screens is the one of the desktop app, in `shared/src/backend/`, so the
desktop tests cover it as well. Code and tests here are in `mobile/`.

"Computer" means the tests that run the real screens, yt-dlp, FFmpeg and QuickJS on a computer. "Emulator"
means the tests in the real app on virtual phones with Android 10 and 16. **Neither uses a real phone or a
video on YouTube.** That is GM-131, and only the owner can do it.

| ID            | Code                                                                                                                                                                                       | Computer                                                                        | Emulator                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| F1, F2        | `src/components/link-bar.tsx`, `src/components/video-panel.tsx`                                                                                                                            | `unit/app.test.tsx`                                                             | `app-tests.mjs`; another site: `function-tests.mjs`                                         |
| F3, F4, F20   | `src/components/quality-picker.tsx`, `src/components/choice-panel.tsx`                                                                                                                     | `unit/app.test.tsx`, `unit/backend.test.ts`                                     | `device/backend.ts`, `function-tests.mjs`: sound only, MKV                                  |
| F5            | `shared/src/backend/video/download-video.ts`                                                                                                                                               | `unit/backend.test.ts`                                                          | `device/backend.ts`, `app-tests.mjs`                                                        |
| F6, F7        | `src/components/now.tsx`, `src/components/last-download.tsx`                                                                                                                               | `unit/backend.test.ts`                                                          | `function-tests.mjs`, and from the notification: `app-tests.mjs`                            |
| F8            | `src/platform/saving.ts`, `Saving.kt`                                                                                                                                                      | `unit/app.test.tsx`, `unit/backend.test.ts`                                     | `function-tests.mjs`: Downloads, a chosen folder, a full phone, a video that does not fit   |
| F9            | `src/engines/engine-store.ts`                                                                                                                                                              | -                                                                               | `device/backend.ts`: a real update from GitHub, a wrong checksum, and going back            |
| F10, F18, F19 | `src/components/next-list.tsx`, `src/components/several-links.tsx`                                                                                                                         | `unit/app.test.tsx`                                                             | `function-tests.mjs`: several links, one failure, the order, removing                       |
| F11           | `src/components/unfinished-downloads.tsx`                                                                                                                                                  | `unit/backend.test.ts`                                                          | `function-tests.mjs`: after a restart, without internet, on a full phone                    |
| F12           | `shared/src/backend/video/download-settings.ts`                                                                                                                                            | `unit/backend.test.ts`                                                          | `device/backend.ts`                                                                         |
| F13           | `src/components/subtitle-picker.tsx`                                                                                                                                                       | Desktop: `engine/subtitles.test.ts`                                             | `function-tests.mjs`: beside the video and inside MKV                                       |
| F14           | `src/components/saved.tsx`                                                                                                                                                                 | `unit/app.test.tsx`                                                             | `app-tests.mjs`, also after a restart                                                       |
| F15           | `src/ui/colours.ts`                                                                                                                                                                        | `unit/rules.test.ts`                                                            | `app-tests.mjs`: pictures                                                                   |
| F16           | `WorkService.kt`, `src/backend/work-notice.ts`                                                                                                                                             | `unit/backend.test.ts`, `unit/time-limit.test.ts`                               | `app-tests.mjs`: with the screen off, and swiped away. The limit of a day: `list-tests.mjs` |
| F17           | `Notices.kt`                                                                                                                                                                               | -                                                                               | `app-tests.mjs`; refused notifications: `function-tests.mjs`                                |
| F21           | `src/components/feedback-button.tsx`                                                                                                                                                       | -                                                                               | `function-tests.mjs`: the form opens. Nothing was sent                                      |
| F22           | `src/backend/opened-link.ts`                                                                                                                                                               | `unit/rules.test.ts`                                                            | `app-tests.mjs`: the share menu                                                             |
| F23           | `shared/src/ui/queue-store.ts`, `shared/src/backend/backend.ts`                                                                                                                            | `unit/app.test.tsx`, `unit/backend.test.ts`                                     | `function-tests.mjs`: Save now                                                              |
| F24           | `Copied.kt`, `shared/src/ui/copied-link.ts`                                                                                                                                                | `unit/app.test.tsx`                                                             | `function-tests.mjs`: filled in once, nothing is saved                                      |
| F25           | `Connections.kt`, `shared/src/backend/connection.ts`                                                                                                                                       | `unit/backend.test.ts`                                                          | `connection-tests.mjs`: Wi-Fi is lost and comes back, one video with mobile data            |
| F27           | `shared/src/backend/video/read-details.ts`, `shared/src/ui/held-back.ts`                                                                                                                   | `unit/app.test.tsx`                                                             | -                                                                                           |
| F45, F46      | `src/components/saved-before.tsx`, `src/components/change-panel.tsx`, `src/components/undo-bar.tsx`                                                                                        | `unit/app.test.tsx`                                                             | -                                                                                           |
| F32           | `src/components/list-panel.tsx`, `src/components/kept-lists.tsx`, `src/components/next-group.tsx`, `shared/src/backend/reading/video-lists.ts`, `shared/src/backend/queue/queue-groups.ts` | `unit/playlists.test.tsx`, `unit/channels.test.tsx`, `unit/kept-lists.test.tsx` | `list-tests.mjs`: into the queue and out again, a folder of its own with numbers            |
| F33           | `src/components/search-panel.tsx`, `shared/src/ui/search-store.ts`, `shared/src/backend/reading/search.ts`                                                                                 | `unit/search.test.tsx`                                                          | -                                                                                           |
| F34           | `src/components/settings/file-settings.tsx`, `src/platform/saving.ts`, `Saving.kt`, `shared/src/backend/video/list-folder.ts`                                                              | `unit/backend.test.ts`                                                          | `list-tests.mjs`                                                                            |
| F43           | `Statuses.kt`, `src/store/status-store.ts`, `src/pages/status-page.tsx`, `src/backend/save-status.ts`                                                                                      | `unit/statuses.test.tsx`                                                        | `status-tests.mjs`: a made-up folder and an empty app with the name of WhatsApp             |
| F47           | `src/components/saved-tile.tsx`                                                                                                                                                            | `unit/app.test.tsx`                                                             | `update-tests.mjs`: the new table                                                           |
| Sign-in       | `src/components/sign-in-dialog.tsx`, `Secrets.kt`                                                                                                                                          | `unit/backend.test.ts`                                                          | `device/backend.ts`: the encryption. No real account was used                               |
| New versions  | `src/backend/app-updater.ts`, `Installer.kt`                                                                                                                                               | `unit/backend.test.ts`                                                          | `function-tests.mjs`: declined, then installed over the old one                             |

## What only one of the two apps has

| What                                                | Where   | Why                                                                                   |
| --------------------------------------------------- | ------- | ------------------------------------------------------------------------------------- |
| A notification as soon as a video link is copied    | Windows | Android lets no app read the clipboard from behind other apps. The share menu does it |
| Progress on the taskbar                             | Windows | On Android the notification shows it                                                  |
| Share button for a saved video                      | Android | Usual on a phone. Could be built for Windows, which has a share window too            |
| Grabmux in the share menu of other apps             | Android | On Windows, `grabmux://` addresses do this. Its share window needs an app package     |
| Cancel in the notification                          | Android | Android asks for this notification. On Windows the window is there                    |
| Going back to the usual save folder with one button | Android | Android's folder window does not offer Downloads. On Windows it can be chosen         |
| A newer Deno without a new version of Grabmux       | Windows | Android runs only programs that came with the app. There it is QuickJS                |

GM-224 in the sheet is the final check of both apps.

## Try one real video on the emulator

Put `[real video]` into the message of a commit to the branch. After the usual tests, the app then reads
and saves one freely licensed video from YouTube. It is never part of the automatic tests, because
YouTube often refuses the addresses of data centres. That says nothing about a phone at home.

Tried once on 2026-12-25, on GitHub's computers. YouTube gave the app no video. On Android 10 it asked for
proof that nobody is a bot, and on Android 16 it called the video not available. The app showed both
answers in plain words.

The owner saved a first real video with the test app on their own phone on 2026-12-25. It worked, and
reading the details was very slow. The phone was not named.

## Not tested anywhere yet

- More than one real video from YouTube, and how often YouTube's bot check stops one on a phone (GM-097).
- Real phones: their own battery savers can stop work behind other apps (GM-131).
- Choosing a folder on a memory card, and a cloud folder.
- Six hours of work in one day, after which Android 15 and newer end it.
- A new version that comes from a published release. The tests bring one from their own server.
- A screen reader. Every control has a name and a role, and large letters were looked at.
