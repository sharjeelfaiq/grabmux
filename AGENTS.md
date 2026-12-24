# Rules for every agent working on Grabmux

Read this file before doing anything in this repository. The tickets live in the
"Grabmux" tab of the owner's Task Tracker sheet.

## How to work

1. Work in ID order, one ticket at a time. Read the whole ticket and its Remarks
   first.
2. Set Status to In Progress and fill Started when you begin. Set Status to Done
   and fill Completed only when every point in Outcome is met and all tests pass.
   If you have no access to the sheet, tell the owner what to update.
3. If a ticket needs the owner, set it to Blocked, say what is needed in Remarks,
   and stop. Continue only if the owner says so.
4. If a ticket and the requirements document disagree, follow the ticket and tell
   the owner.
5. Make one commit per ticket, starting with its ID (for example
   `GM-003 Set up the Electron project`).

## Product

6. Grabmux is a free Windows 11 (64-bit) desktop app that saves single
   public YouTube videos and Shorts at the best quality offered. It runs on the
   user's PC with no server and no account. An optional bookmark or
   Chrome extension may send videos to it, see below.

## Stack

7. Ask the owner before changing any of this:
   - TypeScript
   - Electron
   - React with Vite (electron-vite)
   - Tailwind CSS
   - shadcn/ui
   - Zustand
   - Zod
   - SQLite with better-sqlite3
   - yt-dlp.exe
   - Deno
   - FFmpeg and FFprobe (LGPL build)
   - Vitest
   - Playwright
   - electron-builder
   - electron-updater
   - GitHub Actions

## Never add

8. None of these may be added:
   - DRM bypass
   - private, members-only or purchased videos
   - cookies or sign-in, except the optional YouTube sign-in below
   - telemetry
   - re-encoding
   - playlists
   - channels
   - live streams
   - trimming or editing
   - other sites
   - macOS, Linux, mobile or web versions

### Optional YouTube sign-in

Approved by the owner on 2026-12-22, because YouTube's bot check blocked every
signed-out download on the owner's connection (GM-014).

- Grabmux works without an account. Sign-in is offered only after YouTube's bot
  check has stopped a download, and the user can always decline.
- Before sign-in, warn that YouTube may ban the account and suggest a spare one.
- The session stays on the PC, is stored encrypted, is sent only to YouTube, and
  can be deleted in Settings. It never appears in logs.
- Sign-in must not open private, members-only or purchased videos.
- Do not promise that sign-in gets past the bot check.
- Do not read or break the protection of another browser's cookies.

Google blocks signing in inside apps, so the user chooses a cookie file that they
exported themselves. Do not disguise Grabmux as another browser to get around
this. `src/main/session/session-store.ts` is the only place that handles the
session. The development command `npm run try` uses its own, from
`.dev/youtube-cookies.txt`.

### Sending videos from Chrome

Approved by the owner on 2026-12-24 (GM-072 to GM-074).

- The bookmark and the extension only tell the Grabmux app which video to show. The app
  does all reading and downloading, and works fully without them.
- An address that opens Grabmux only shows the video. It never starts a download, adds
  to the queue or changes a setting, because any website can open such an address.
- The extension asks for `activeTab` and `contextMenus` only. It never reads cookies,
  sign-in data or the browsing history, and contacts no server.
- The Chrome Web Store does not allow an extension that only opens another app, or one
  that helps to download copyrighted videos without permission. Do not submit it there
  unless the owner decides to, and never disguise what it does.

## Never claim

9. Never claim that Grabmux avoids YouTube's bot check. This applies to the app,
   the README, release notes and every other text.

## Working with the code

10. Before searching for or reading code, ask CodeGraph: its MCP tool, or
    `codegraph explore "<names or question>"`. Its index, `.codegraph/`, stays on
    each PC. If it is missing, search the usual way. Do not create or rebuild it
    unless the owner asks.
11. For how features, files and documents connect, use graphify:
    `graphify query "<question>"`, `graphify callers NAME`, or
    `graphify-out/GRAPH_REPORT.md`. The graph is a snapshot, so trust the code
    where they differ. Refresh it only when the owner asks, in its own commit.
12. Run `git status` before editing, and leave changes you did not make alone.
13. Change only what the ticket needs. No unrelated refactoring.
14. Never put secrets, cookies or session data in code, documents, logs or output.
15. Keep each fact in one place and import it from there: the app name in
    `src/shared/app-info.ts`, messages between the page and the backend in
    `src/shared/api.ts`, and program versions in `engines.json`.
16. Before each commit, run `npm run typecheck`, `npm run lint`,
    `npm run format:check`, `npm test`, `npm run test:engine` and
    `npm run test:window`. For packaging changes, also run `npm run pack` and
    `npm run test:packaged`. Report any check you could not run.
