# The button over other apps

The owner wanted this on 2026-12-31 (GM-577): a Grabmux button over the videos in other apps that opens the panel for
downloads. [requirements.md](requirements.md#the-button-over-other-apps-f70-gm-577) says what it does and
[security.md](../security.md) what it may see. It needs Android's access called accessibility.

The owner decided that it is taken out again when somebody cannot install or update Grabmux because of it, or when it does
not work on a real phone. Google Play Protect can block an app with this access that does not come from a store. Nobody is ever
asked to switch Play Protect off.

## How it works

1. `ButtonService.kt` hears from Android which app comes to the front, and shows `FloatingIcon.kt` over a picked one.
2. After a tap, `Screen.kt` presses Share and Copy link. `Apps.kt` has the names of the apps, their sites and their own words, and
   `Words.kt` the usual words in eleven languages. When an app has changed, one of these two files is usually all that has to follow.
3. `CopiedLink.kt` reads what was copied since the tap. Android shows it only to the app in front, so a window that nobody sees takes
   the focus for a moment. Android then says that Grabmux has pasted something.
4. The link goes to `ShareEntry.kt` like one from the share menu.

What the user picked and where the button stands is kept in the file `button` of Android's preferences, not in the settings of Grabmux.

## Installing and turning on

Android 13 and newer call the access a restricted setting for an app that came from a browser or a file. The user opens App info of
Grabmux, presses the three dots at the top and then Allow restricted settings
([source](https://support.google.com/android/answer/12623953)). Settings in Grabmux says so after the first try.

A test copy from GitHub has the name Grabmux Test and is signed with the public test key of React Native, like every test copy
before. So it is installed over an earlier one with the same or a lower version number, and beside the real Grabmux.

## What only a real phone can show

Whether Play Protect lets it be installed, new and as an update. Whether the buttons of the real apps are found, in English
and in Urdu. How long it takes there, whether bank apps open while it is on, and the battery after a day.

## How to take it out

1. Delete `mobile/modules/grabmux-button/`, `mobile/src/features/button/`, `mobile/tests/unit/button/` and this page. The module brings
   its own manifest, so Android then finds no trace of the access in the app.
2. Take the lines about it out of these files. A test finds every file that names it and is missing here.

- Whole files: `mobile/scripts/emulator/StandIn.java`, `mobile/scripts/emulator/button-tests.mjs`, `mobile/tests/native/button.ts`
- Code: `mobile/jest.config.js`, `mobile/scripts/emulator/run-all.sh`, `mobile/scripts/emulator/stand-in.sh`, `mobile/src/features/settings/app-settings.tsx`, `mobile/tests/preview/vite.config.mjs`, `shared/scripts/features.ts`, `shared/src/facts/app/functions-after.ts`, `shared/src/facts/guide/function-words.ts`
- Documents: `AGENTS.md`, `docs/android/requirements-check.md`, `docs/android/requirements.md`, `docs/code.md`, `docs/design/README.md`, `docs/design/functions.md`, `docs/in-step.md`, `docs/requirements-check.md`, `docs/requirements.md`, `docs/security.md`
