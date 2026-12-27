# The folder plan

Status: a proposal of 12/27/2026 for GM-315. **Nothing has been moved yet.** GM-317 and GM-318 move the files after the
owner has said yes to the first table. Then this page is deleted, and [code.md](code.md) has the table.

It covers the 750 files of `shared/src`, `desktop/src` and `mobile/src`. 512 of them move, and no folder has more than 23 files.

## The features

The names are the same in `shared/`, `desktop/` and `mobile/`. A feature without code in one of them has no folder there.

| Folder      | What belongs in it                                                                          | What does not, and where it is                       |
| ----------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `video`     | Reading one video and choosing how it is saved: quality, type, presets, extra files         | Cutting it (parts), what its file looks like (files) |
| `files`     | What the saved file is: name, folder, sound format, cover, chapters and details in it       | Which files were saved (saved)                       |
| `parts`     | A part of a video, splitting it into several files, sponsor parts                           | The chapters inside a file (files)                   |
| `downloads` | What is being saved now: the steps with yt-dlp and FFmpeg, progress, unfinished files       | What waits (queue), streams (live)                   |
| `queue`     | What waits: order, groups, start at a time, pause, undo                                     | Lists that are followed (lists)                      |
| `live`      | Streams that are still running or planned: record them or wait for them                     | Videos that are finished (downloads)                 |
| `saved`     | What was saved before: the page Saved, collections, search in it, links as a file, deleting | Playing it (watch, listen)                           |
| `watch`     | Watching saved videos and photos on the whole screen                                        | Only hearing them (listen)                           |
| `listen`    | Hearing saved files, also with the screen off                                               | The short sounds of Grabmux itself (app)             |
| `lists`     | Playlists, channels and profiles, and following them                                        | A few links that the user pasted (sites)             |
| `search`    | Searching for videos on YouTube                                                             | Searching in what was saved (saved)                  |
| `sites`     | Which sites and links Grabmux knows, pasted and copied links, how each site is read         | Signing in there (sign-in)                           |
| `sign-in`   | The optional sign-in for a site, and the bot check that can lead to it                      | Everything else about a site (sites)                 |
| `text`      | Subtitles, and reading the text of a video                                                  | Sound in another language (video)                    |
| `send`      | Sending saved videos between the phone and the PC                                           | Sharing with another app (saved)                     |
| `statuses`  | WhatsApp statuses. Only on Android, because WhatsApp on a PC keeps them locked              | Watching one that is open (watch)                    |
| `settings`  | The page Settings with its groups, and moving everything to another device                  | A choice for one video only (video)                  |
| `internet`  | How Grabmux goes online: proxy, connections that cost data, lost internet                   | Links and sites (sites)                              |
| `engines`   | The programs inside Grabmux, like yt-dlp: versions, updates, own additions, self-test       | New versions of Grabmux itself (app)                 |
| `problems`  | What went wrong: failures, crashes, damaged data, outages, logs, reports                    | Downloads that wait on purpose (queue)               |
| `app`       | Grabmux as a whole: start, navigation, notifications and sounds, its updates, licences      | Anything that belongs to one feature only            |

Compared with the list in GM-315, five are new: `files`, `parts`, `live`, `sign-in` and `internet`. Without them `video` would
have about 60 files, and the sign-in would lose the folder of its own that [AGENTS.md](../AGENTS.md) asks for. `app` is new
too, for what belongs to no single feature.

## Where the features are

| Place                                          | What it is                                                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `shared/src/facts/<feature>/`                  | What both sides know: links of a site, names of qualities, limits, texts of failures                            |
| `shared/src/messages/`                         | The form of the messages between the screens and the backend. One file for each subject, so no folders below it |
| `shared/src/backend/<feature>/`                | The work behind the screens                                                                                     |
| `shared/src/ui/<feature>/`                     | Stores, texts and choices for the screens of both apps                                                          |
| `desktop/src/renderer/src/features/<feature>/` | What Windows draws                                                                                              |
| `mobile/src/features/<feature>/`               | What Android draws, with its stores                                                                             |
| `desktop/src/main/<feature>/`                  | What only Windows does. `ai`, `terminal`, `outside`, `window`, `platform` and `database` stay as they are       |

Not a feature:

- `common` has small helpers that at least three features use, like the text for a file size.
- `ui` in each app has plain building blocks that know nothing of a feature, like a button.
- `pages`, `platform`, `database` and `mobile/src/backend` keep their places.

Three points differ from the wording of GM-317 or GM-315, and need the owner's yes with the table:

1. `messages` stays one flat folder. It has 21 files that already have the names of their subjects.
2. A building block may be in `ui` when fewer than three features use it, if it knows nothing of a feature.
3. `facts` is a new folder. Without it, 60 files would stay side by side in `shared/src`.

## The new place of every file

Files that are not named here stay where they are.

### Shared

- **`shared/src/backend/app/`** from `shared/src/backend/`: about.ts, app-updates.ts, notices.ts, open-page.ts, stay-awake.ts, teller.ts
- **`shared/src/backend/common/`** from `shared/src/backend/`: base64.ts, error-text.ts, private-text.ts, run-watched.ts, running.ts
- **`shared/src/backend/downloads/`** from `shared/src/backend/video/`: check-file.ts, classify-failure.ts, download-video.ts, failure-kind.ts, fetch-streams.ts, ffmpeg-args.ts, finish-video.ts, improve-video.ts, merge-streams.ts, probe.ts, progress.ts, remake-file.ts, slow-watch.ts, space.ts, work-folder.ts, yt-dlp.ts
- **`shared/src/backend/files/`** from `shared/src/backend/video/`: about-files.ts, chapters.ts, convert-sound.ts, cover.ts, extra-files.ts, fetch-picture.ts, file-details.ts, file-name.ts, folders.ts, list-folder.ts, pictures.ts, save-files.ts, song.ts
- **`shared/src/backend/internet/`** from `shared/src/backend/`: connection.ts, lost-internet.ts; from `shared/src/backend/proxy/`: own-connection.ts
- **`shared/src/backend/lists/`** from `shared/src/backend/reading/`: follow-limits.ts, follow-notices.ts, followed-lists.ts, kept-lists.ts, list-answers.ts, list-requests.ts, list-videos.ts, video-lists.ts; from `shared/src/backend/video/`: read-list.ts
- **`shared/src/backend/live/`** from `shared/src/backend/downloads/`: recordings.ts; from `shared/src/backend/planned/`: look-for-planned.ts, planned-facts.ts, planned-streams.ts; from `shared/src/backend/video/`: live-streams.ts, record-live.ts
- **`shared/src/backend/parts/`** from `shared/src/backend/`: sponsor-block.ts; from `shared/src/backend/video/`: cut-part.ts, cut-subtitles.ts, cuts.ts, split-video.ts, sponsor-parts.ts
- **`shared/src/backend/problems/`** from `shared/src/backend/`: crashes.ts, health.ts, log-files.ts, logs.ts, outage-notice.ts
- **`shared/src/backend/saved/`** from `shared/src/backend/`: failed-videos.ts, link-files.ts, saved-videos.ts
- **`shared/src/backend/search/`** from `shared/src/backend/reading/`: search.ts
- **`shared/src/backend/send/`** from `shared/src/backend/`: safe-name.ts
- **`shared/src/backend/settings/`** from `shared/src/backend/`: user-settings.ts; from `shared/src/backend/backup/`: backup-file.ts, backups.ts
- **`shared/src/backend/sign-in/`** from `shared/src/backend/`: bot-checks.ts; from `shared/src/backend/session/`: extensions.ts, session-file.ts, session-requests.ts, session-sites.ts, session-store.ts, sessions.ts
- **`shared/src/backend/sites/`** from `shared/src/backend/video/`: dailymotion.ts, music.ts, post-names.ts, post-schema.ts, social-posts.ts, stories.ts, story-photo.ts, untested-page.ts, vimeo.ts
- **`shared/src/backend/text/`** from `shared/src/backend/reading/`: video-texts.ts; from `shared/src/backend/video/`: list-subtitles.ts, paragraphs.ts, plain-text.ts, subtitles.ts
- **`shared/src/backend/video/`** from `shared/src/backend/reading/`: read-link.ts, readings.ts, video-for-page.ts
- **`shared/src/common/`** from `shared/src/`: count-videos.ts, format-bytes.ts, format-duration.ts, time-text.ts
- **`shared/src/facts/app/`** from `shared/src/`: release-tags.ts, sounds.ts, theme.ts
- **`shared/src/facts/downloads/`** from `shared/src/`: format-time-left.ts, pace.ts, speed-limit.ts
- **`shared/src/facts/engines/`** from `shared/src/reliability/`: age.ts, result.ts
- **`shared/src/facts/files/`** from `shared/src/`: naming.ts, song.ts, sound-format.ts
- **`shared/src/facts/internet/`** from `shared/src/`: proxy.ts, public-address.ts
- **`shared/src/facts/lists/`** from `shared/src/`: follow.ts, list-filter.ts, list-link.ts, list-size.ts
- **`shared/src/facts/live/`** from `shared/src/`: live.ts, planned.ts, recording-limit.ts
- **`shared/src/facts/parts/`** from `shared/src/`: part.ts, split.ts, sponsors.ts
- **`shared/src/facts/problems/`** from `shared/src/`: failure-texts.ts, failures.ts, health.ts, outage.ts, reports.ts
- **`shared/src/facts/queue/`** from `shared/src/`: next-time.ts
- **`shared/src/facts/saved/`** from `shared/src/`: link-file.ts, saved-id.ts
- **`shared/src/facts/search/`** from `shared/src/`: search.ts
- **`shared/src/facts/send/`** from `shared/src/`: send-address.ts, send-texts.ts
- **`shared/src/facts/sites/`** from `shared/src/`: link-parts.ts, link-time.ts, music-list-links.ts, music-site-links.ts, parse-url.ts, post-site-links.ts, site-links.ts, site-list.ts, site-schema.ts, sites.ts, stream-list-links.ts, stream-site-links.ts, untested-link.ts, untested-sites.json, video-link.ts, video-site-links.ts
- **`shared/src/facts/statuses/`** from `shared/src/`: status.ts
- **`shared/src/facts/text/`** from `shared/src/`: language-codes.ts, language-names.ts, subtitles.ts, video-text.ts
- **`shared/src/facts/video/`** from `shared/src/`: choose-version.ts, extras.ts, picture.ts, preset.ts, quality.ts, sound-languages.ts
- **`shared/src/facts/watch/`** from `shared/src/`: watch-address.ts
- **`shared/src/ui/app/`** from `shared/src/ui/`: about.ts, app-store.ts, app-update-store.ts, home.ts, load-at-start.ts, news.ts
- **`shared/src/ui/common/`** from `shared/src/ui/`: date-text.ts, grabmux.ts, icons.ts, undo-store.ts, way.ts, words.ts
- **`shared/src/ui/downloads/`** from `shared/src/ui/`: download-store.ts, progress-text.ts, running-now.ts, speed-choice.ts, unfinished-store.ts
- **`shared/src/ui/engines/`** from `shared/src/ui/`: engine-versions.ts
- **`shared/src/ui/files/`** from `shared/src/ui/`: naming-choices.ts, song-choices.ts
- **`shared/src/ui/internet/`** from `shared/src/ui/`: proxy-form.ts
- **`shared/src/ui/listen/`** from `shared/src/ui/`: listen-store.ts, listen-view.ts
- **`shared/src/ui/lists/`** from `shared/src/ui/`: channel-store.ts, kept-lists.ts, kept-store.ts, list-space.ts, list-store.ts, list-texts.ts, list-view.ts, ticked-range.ts
- **`shared/src/ui/live/`** from `shared/src/ui/`: live.ts, planned-list.ts, planned-store.ts
- **`shared/src/ui/parts/`** from `shared/src/ui/`: part-choices.ts, split-choices.ts, sponsor-store.ts
- **`shared/src/ui/problems/`** from `shared/src/ui/`: crash.ts, cut-off.ts, damaged.ts, failure-step.ts, outage-store.ts
- **`shared/src/ui/queue/`** from `shared/src/ui/`: change-store.ts, hold.ts, queue-store.ts, queue-view.ts, schedule-store.ts
- **`shared/src/ui/saved/`** from `shared/src/ui/`: collection-store.ts, copy-store.ts, history-list.ts, history-store.ts, history-view.ts, link-file-store.ts, saved-before.ts
- **`shared/src/ui/search/`** from `shared/src/ui/`: search-store.ts, untested-search.ts
- **`shared/src/ui/send/`** from `shared/src/ui/`: send-store.ts, send-view.ts
- **`shared/src/ui/settings/`** from `shared/src/ui/`: backup-store.ts, settings-choices.ts, settings-in-turn.ts, sponsor-settings.ts
- **`shared/src/ui/sign-in/`** from `shared/src/ui/`: blocked.ts, bot-check.ts, held-back.ts, sign-in.ts
- **`shared/src/ui/sites/`** from `shared/src/ui/`: copied-link.ts, link-offer.ts, links-to-add.ts, post.ts, story-notice.ts, untested.ts
- **`shared/src/ui/text/`** from `shared/src/ui/`: subtitle-choices.ts, video-text-store.ts
- **`shared/src/ui/video/`** from `shared/src/ui/`: choices-again.ts, choices.ts, download-page.ts, extra-choices.ts, general-quality.ts, picture-choices.ts, picture.ts, preset-choices.ts, preset-store.ts, quality-tiles.ts, size-limit.ts, size-text.ts, sound-choices.ts, video-facts.ts, video-options.ts, video-state.ts, video-store.ts
- **`shared/src/ui/watch/`** from `shared/src/ui/`: watch-store.ts

### Windows

- **`desktop/src/main/app/`** from `desktop/src/main/`: app-protocol.ts, app-updates.ts, dialogs.ts, encrypted-files.ts, keep-awake.ts, licences.ts, notifications.ts, powershell.ts, quiet.ts, security.ts, update-signature.ts; from `desktop/src/main/backend/`: connect.ts
- **`desktop/src/main/internet/`** from `desktop/src/main/`: metered.ts; from `desktop/src/main/connection/`: certificates.ts, connection.ts, own-request.ts, tunnel.ts
- **`desktop/src/main/problems/`** from `desktop/src/main/`: crash-watch.ts
- **`desktop/src/main/saved/`** from `desktop/src/main/`: delete-file.ts
- **`desktop/src/main/sites/`** from `desktop/src/main/`: copied-links.ts
- **`desktop/src/main/window/`** from `desktop/src/main/`: close-guard.ts, taskbar.ts, window-colours.ts, window-size.ts
- **`desktop/src/renderer/src/features/app/`** from `desktop/src/renderer/src/components/`: app-update.tsx, feedback-button.tsx, logo.tsx, notices.tsx, permission-notice.tsx, top-bar.tsx, undo-bar.tsx
- **`desktop/src/renderer/src/features/downloads/`** from `desktop/src/renderer/src/components/`: last-download.tsx, now.tsx, stop-dialog.tsx, unfinished-downloads.tsx
- **`desktop/src/renderer/src/features/engines/`** from `desktop/src/renderer/src/components/`: engine-versions.tsx
- **`desktop/src/renderer/src/features/files/`** from `desktop/src/renderer/src/components/`: save-folder.tsx, song-form.tsx
- **`desktop/src/renderer/src/features/listen/`** from `desktop/src/renderer/src/components/`: listening.tsx; from `desktop/src/renderer/src/lib/`: play-sound.ts, sound-output.ts
- **`desktop/src/renderer/src/features/lists/`** from `desktop/src/renderer/src/components/`: kept-lists.tsx, kept-panel.tsx, list-choices.tsx, list-panel.tsx, list-rows.tsx, other-lists.tsx
- **`desktop/src/renderer/src/features/live/`** from `desktop/src/renderer/src/components/`: live-choices.tsx, planned.tsx
- **`desktop/src/renderer/src/features/parts/`** from `desktop/src/renderer/src/components/`: part-picker.tsx, split-picker.tsx
- **`desktop/src/renderer/src/features/problems/`** from `desktop/src/renderer/src/components/`: crash-page.tsx, cut-off.tsx, failure-message.tsx, outage.tsx, problem.tsx
- **`desktop/src/renderer/src/features/queue/`** from `desktop/src/renderer/src/components/`: change-panel.tsx, next-group.tsx, next-list.tsx, next-row.tsx, schedule.tsx
- **`desktop/src/renderer/src/features/saved/`** from `desktop/src/renderer/src/components/`: collections.tsx, delete-dialog.tsx, found-below.tsx, history-order.tsx, saved-before.tsx, saved-files.tsx, saved-tile.tsx, saved.tsx; from `desktop/src/renderer/src/lib/`: drag-out.ts
- **`desktop/src/renderer/src/features/search/`** from `desktop/src/renderer/src/components/`: search-panel.tsx, untested-search.tsx
- **`desktop/src/renderer/src/features/send/`** from `desktop/src/renderer/src/components/`: send-panel.tsx
- **`desktop/src/renderer/src/features/settings/`** from `desktop/src/renderer/src/components/settings/`: ai-settings.tsx, app-settings.tsx, backup.tsx, devices.tsx, file-settings.tsx, health-report.tsx, help-settings.tsx, internet-settings.tsx, line.tsx, link-file.tsx, list-settings.tsx, pick-one.tsx, preset-settings.tsx, proxy-settings.tsx, saving-settings.tsx, sign-in-settings.tsx, sponsor-settings.tsx, subtitle-settings.tsx
- **`desktop/src/renderer/src/features/sign-in/`** from `desktop/src/renderer/src/components/`: bot-check.tsx, password-form.tsx, sign-in-dialog.tsx
- **`desktop/src/renderer/src/features/sites/`** from `desktop/src/renderer/src/components/`: drop-file.tsx, link-field.tsx, post-videos.tsx, several-links.tsx
- **`desktop/src/renderer/src/features/text/`** from `desktop/src/renderer/src/components/`: subtitle-picker.tsx, video-text.tsx
- **`desktop/src/renderer/src/features/video/`** from `desktop/src/renderer/src/components/`: choice-panel.tsx, extra-picker.tsx, general-quality.tsx, notice.tsx, option-steps.tsx, panel-parts.tsx, picture.tsx, preset-bar.tsx, quality-picker.tsx, size-limit.tsx, sound-picker.tsx, type-picker.tsx, video-offers.tsx, video-panel.tsx
- **`desktop/src/renderer/src/features/watch/`** from `desktop/src/renderer/src/components/watch/`: saved-photo.tsx, saved-video.tsx, watch-keys.ts, watch-options.tsx
- **`desktop/src/renderer/src/ui/`** from `desktop/src/renderer/src/components/`: rows.tsx, soft-picture.tsx; from `desktop/src/renderer/src/components/ui/`: button.tsx, dialog.tsx, icon.tsx, line-button.tsx, more-menu.tsx, moving.tsx, named.tsx, native-select.tsx, notice.ts, page.ts, panel.tsx, position.tsx, progress.tsx, radio-choices.tsx, radio.tsx, switch.tsx, text-field.tsx, tick.tsx, word-tabs.tsx

### Android

- **`mobile/src/backend/`** from `mobile/src/database/`: open-database.ts; from `mobile/src/engines/`: engine-store.ts, self-test.ts, start-script.ts
- **`mobile/src/features/app/`** from `mobile/src/components/`: app-update.tsx, bottom-bar.tsx, feedback-button.tsx, notices.tsx, page-layout.tsx, permission-notice.tsx, start-problem.tsx, top-bar.tsx, undo-bar.tsx; from `mobile/src/store/`: install-problem.ts, notification-permission.ts, phone-steps.ts, place-store.ts, text-store.ts
- **`mobile/src/features/downloads/`** from `mobile/src/components/`: last-download.tsx, now.tsx, stop-dialog.tsx, unfinished-downloads.tsx
- **`mobile/src/features/engines/`** from `mobile/src/components/`: engine-versions.tsx
- **`mobile/src/features/files/`** from `mobile/src/components/`: save-folder.tsx, song-form.tsx
- **`mobile/src/features/listen/`** from `mobile/src/components/`: listening.tsx; from `mobile/src/store/`: play-sound.ts, sound-output.ts
- **`mobile/src/features/lists/`** from `mobile/src/components/`: kept-lists.tsx, kept-panel.tsx, list-choices.tsx, list-panel.tsx, other-lists.tsx
- **`mobile/src/features/live/`** from `mobile/src/components/`: live-choices.tsx, planned.tsx
- **`mobile/src/features/parts/`** from `mobile/src/components/`: part-picker.tsx, part-range.tsx, split-picker.tsx
- **`mobile/src/features/problems/`** from `mobile/src/components/`: crash-page.tsx, cut-off.tsx, damaged-start.tsx, failure-message.tsx, outage.tsx
- **`mobile/src/features/queue/`** from `mobile/src/components/`: change-panel.tsx, exact-start.tsx, next-group.tsx, next-list.tsx, next-row.tsx, schedule.tsx, time.tsx
- **`mobile/src/features/saved/`** from `mobile/src/components/`: collections.tsx, delete-dialog.tsx, history-order.tsx, saved-before.tsx, saved-files.tsx, saved-tile.tsx, saved.tsx, share.ts
- **`mobile/src/features/search/`** from `mobile/src/components/`: search-panel.tsx, untested-search.tsx
- **`mobile/src/features/send/`** from `mobile/src/components/`: send-panel.tsx
- **`mobile/src/features/settings/`** from `mobile/src/components/settings/`: app-settings.tsx, backup.tsx, devices.tsx, file-settings.tsx, health-report.tsx, internet-settings.tsx, line.tsx, link-file.tsx, preset-settings.tsx, proxy-settings.tsx, saving-settings.tsx, sign-in-settings.tsx, sound-settings.tsx, sponsor-settings.tsx, subtitle-settings.tsx
- **`mobile/src/features/sign-in/`** from `mobile/src/components/`: bot-check.tsx, password-form.tsx, sign-in-dialog.tsx
- **`mobile/src/features/sites/`** from `mobile/src/components/`: link-field.tsx, post-videos.tsx, several-links.tsx
- **`mobile/src/features/statuses/`** from `mobile/src/components/`: status-filters.tsx, status-save-bar.tsx, status-tiles.tsx; from `mobile/src/store/`: open-status.ts, save-status.ts, status-store.ts
- **`mobile/src/features/text/`** from `mobile/src/components/`: subtitle-picker.tsx, video-text.tsx
- **`mobile/src/features/video/`** from `mobile/src/components/`: choice-panel.tsx, extra-picker.tsx, general-quality.tsx, notice.tsx, option-steps.tsx, panel-parts.tsx, picture.tsx, preset-bar.tsx, quality-picker.tsx, size-limit.tsx, sound-picker.tsx, type-picker.tsx, video-offers.tsx, video-panel.tsx
- **`mobile/src/features/watch/`** from `mobile/src/components/watch/`: own-doing.ts, position-line.tsx, saved-photo.tsx, saved-video.tsx, size.ts, status-save.tsx, watch-controls.tsx, watch-keys.ts, watch-options.tsx
- **`mobile/src/ui/`** from `mobile/src/components/`: rows.tsx

## Left over

Deleted in the same pull request as this proposal: `mobile/cut-off.db` with its two companions. The test
`mobile/tests/unit/cut-off.test.tsx` was run again without them. It writes into a temporary folder and did not make
them again. `.gitignore` keeps databases out from now on.

Seen, and not deleted. GM-320 looks at everything once more and proves it:

- `docs/design/pictures/` has 22 pictures of the design up to Windows 1.5.0. No text names them. `website/src/lib/pictures.ts`
  puts their names together for a published version before 1.6.0, which does not come back.
