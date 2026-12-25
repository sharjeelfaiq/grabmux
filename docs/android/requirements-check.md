# Requirements check of the Android app

Checked on 2026-12-25 for GM-129. Each function of [requirements.md](requirements.md) with its code and
tests. The code behind the screens is the one of the desktop app, in `shared/src/backend/`, so the
desktop tests cover it as well. Code and tests here are in `mobile/`.

"Computer" means the tests that run the real screens, yt-dlp, FFmpeg and QuickJS on a computer. "Emulator"
means the tests in the real app on virtual phones with Android 10 and 16. **Neither uses a real phone or a
video on YouTube.** That is GM-131, and only the owner can do it.

| ID            | Code                                                                       | Computer                                    | Emulator                                                                                  |
| ------------- | -------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------- |
| F1, F2        | `src/components/link-field.tsx`, `src/components/video-summary.tsx`        | `unit/app.test.tsx`                         | `app-tests.mjs`; a playlist and another site: `function-tests.mjs`                        |
| F3, F4, F20   | `src/components/quality-picker.tsx`, `src/components/format-picker.tsx`    | `unit/app.test.tsx`, `unit/backend.test.ts` | `device/backend.ts`, `function-tests.mjs`: sound only, MKV                                |
| F5            | `shared/src/backend/video/download-video.ts`                               | `unit/backend.test.ts`                      | `device/backend.ts`, `app-tests.mjs`                                                      |
| F6, F7        | `src/components/download-progress.tsx`, `src/components/joining-lines.tsx` | `unit/backend.test.ts`                      | `function-tests.mjs`, and from the notification: `app-tests.mjs`                          |
| F8            | `src/platform/saving.ts`, `Saving.kt`                                      | `unit/app.test.tsx`, `unit/backend.test.ts` | `function-tests.mjs`: Downloads, a chosen folder, a full phone, a video that does not fit |
| F9            | `src/engines/engine-store.ts`                                              | -                                           | `device/backend.ts`: a real update from GitHub, a wrong checksum, and going back          |
| F10, F18, F19 | `src/pages/queue-page.tsx`, `src/components/several-links.tsx`             | `unit/app.test.tsx`                         | `function-tests.mjs`: several links, one failure, the order, removing                     |
| F11           | `src/components/unfinished-downloads.tsx`                                  | `unit/backend.test.ts`                      | `function-tests.mjs`: after a restart, without internet, on a full phone                  |
| F12           | `shared/src/backend/video/download-settings.ts`                            | `unit/backend.test.ts`                      | `device/backend.ts`                                                                       |
| F13           | `src/components/subtitle-picker.tsx`                                       | Desktop: `engine/subtitles.test.ts`         | `function-tests.mjs`: beside the video and inside MKV                                     |
| F14           | `src/pages/history-page.tsx`                                               | `unit/app.test.tsx`                         | `app-tests.mjs`, also after a restart                                                     |
| F15           | `src/ui/colours.ts`                                                        | `unit/rules.test.ts`                        | `app-tests.mjs`: pictures                                                                 |
| F16           | `WorkService.kt`, `src/backend/work-notice.ts`                             | `unit/backend.test.ts`                      | `app-tests.mjs`: with the screen off, and swiped away                                     |
| F17           | `Notices.kt`                                                               | -                                           | `app-tests.mjs`; refused notifications: `function-tests.mjs`                              |
| F21           | `src/components/feedback-button.tsx`                                       | -                                           | `function-tests.mjs`: the form opens. Nothing was sent                                    |
| F22           | `src/backend/opened-link.ts`                                               | `unit/rules.test.ts`                        | `app-tests.mjs`: the share menu                                                           |
| Sign-in       | `src/components/sign-in-dialog.tsx`, `Secrets.kt`                          | `unit/backend.test.ts`                      | `device/backend.ts`: the encryption. No real account was used                             |
| New versions  | `src/backend/app-updater.ts`, `Installer.kt`                               | `unit/backend.test.ts`                      | `function-tests.mjs`: declined, then installed over the old one                           |

## Try one real video on the emulator

Put `[real video]` into the message of a commit to the branch. After the usual tests, the app then reads
and saves one freely licensed video from YouTube. It is never part of the automatic tests, because
YouTube often refuses the addresses of data centres. That says nothing about a phone at home.

Tried once on 2026-12-25, on GitHub's computers. YouTube gave the app no video. On Android 10 it asked for
proof that nobody is a bot, and on Android 16 it called the video not available. The app showed both
answers in plain words. A download on a real connection is still untested.

## Not tested anywhere yet

- A real video from YouTube, and whether YouTube's bot check stops it on a phone (GM-097).
- Real phones: their own battery savers can stop work behind other apps (GM-131).
- Choosing a folder on a memory card, and a cloud folder.
- Six hours of work in one day, after which Android 15 and newer end it.
- A new version that comes from a published release. The tests bring one from their own server.
- A screen reader. Every control has a name and a role, and large letters were looked at.
