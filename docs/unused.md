# What is no longer used

The list of GM-320, made on 2026-12-27 from `main` with pull request 48. The owner agreed to all of it. GM-321
has deleted the pictures, the old sentences, `graph.html` and the branches. The package is left for GM-323,
which also deletes this page.

**In short:** little is left over. No code, no setting, no text and no sample without a use was found in the two
apps. What can go are pictures, one package, a test database and old branches.

## How it was looked for

1. [knip](https://knip.dev) once in each folder, without adding it to the project.
2. Each import in the whole repository, because knip does not see that `shared/` is used by two apps.
3. Each find as a name in text, in the settings of the build tools, in workflows, installers and documents, and
   as a name that is put together while the program runs.
4. `npm run check-code`, which finds exports and methods without a use with every change.

## Remove

| What                                                                                                                                                             | Size                                 | Why it seems unused, and the proof                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mobile/cut-off.db`, `-shm`, `-wal`                                                                                                                              | 0.14 MB                              | Made by a test. Already deleted on the branch of GM-315, and the test no longer makes them                                                                                                                                                                                              |
| `docs/design/pictures/`: 16 of the 22 pictures, namely `about`, `first`, `history`, `problem`, `queue`, `saved`, `settings`, `small`, each in light and dark     | 0.53 MB                              | The old design up to 1.5.0. No text and no code names them. `start`, `video` and `downloading` stay: `website/src/lib/pictures.ts` puts their names together, and the tests of the website build it with old releases                                                                   |
| `@playwright/test` in `mobile/package.json`                                                                                                                      | 19 MB when installed, not in the app | No file in `mobile/` uses it. The pictures of the preview are made with Electron                                                                                                                                                                                                        |
| Two old sentences: `docs/design/README.md` says that `docs/launch/texts.md` uses these pictures, and `docs/maintenance.md` that new pictures go into this folder | 2 lines                              | Both use `docs/design/new` since 1.6.0                                                                                                                                                                                                                                                  |
| 91 of the 107 branches on GitHub besides `main`                                                                                                                  | Little                               | Their work is in `main`. Some were merged with exactly their present state. The others, `next/...`, are one chain up to `next/phone-faults`, which came into `main` with pull request 45, or earlier drafts of the same tickets. The 58 lines that differ were changed later on purpose |

## Ask the owner

| What                                                                                                                                                  | Size                          | The question                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `graphify-out/`                                                                                                                                       | 0.96 MB, a tenth of all files | It shows the code of 2026-12-22, before it was moved into `desktop`, `mobile` and `shared`, so its answers are wrong today. AGENTS.md says that only you decide about it. Recommended: delete `graph.html`, and make the graph again after GM-319, or drop graphify |
| `.codegraph/.gitignore`                                                                                                                               | 1 file                        | Keeps the index of CodeGraph out of git on each PC. Recommended: keep                                                                                                                                                                                               |
| 8 branches: `android-probe`, `android-speed`, `test-app`, `test/5`, `trial/broken-desktop`, `trial/broken-mobile`, `trial/broken-shared`, `try/quiet` | Little                        | Trials that were never meant for `main`. Recommended: delete all but `test-app`, until you no longer need the test apps                                                                                                                                             |

## Keep, although it looks unused

Nobody should delete these later:

| What                                                                                                                          | Why it stays                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Steps that update old databases, and `shared/tests/old-databases.ts`                                                          | People still have the old versions                                                                         |
| `notice.json` and the branch `downloads`                                                                                      | Published apps and the README ask for them                                                                 |
| `docs/licences.md`, the sources and licences                                                                                  | The GPL and the LGPL require them                                                                          |
| `desktop/tests/samples/`                                                                                                      | Real answers of sites. Each one is read by a test                                                          |
| `mobile/src/platform/node/*.ts`                                                                                               | `metro.config.js` puts them in place of Node's own parts, so no import names them                          |
| `shared/platform/*.d.ts`                                                                                                      | Say what each app has to bring. TypeScript reads them                                                      |
| `mobile/assets/self-test/self-test-video.webm`                                                                                | Its name is put together in `mobile/src/engines/self-test.ts`                                              |
| `mobile/tests/preview/`                                                                                                       | Draws the phone app on a PC, for the pictures. Started by hand                                             |
| `desktop/scripts/acceptance.ts`, `trial.ts`, `test-kit.ts`                                                                    | Started by hand, see [requirements-check.md](requirements-check.md) and [maintenance.md](maintenance.md)   |
| Scripts named `format` and `start` in the four `package.json`                                                                 | Everybody who knows such projects expects them                                                             |
| Functions in Kotlin that nothing in our code calls, like `onStartJob`                                                         | Android calls them. All 28 files were looked at                                                            |
| `REPORT_PAGE_FORM` in `shared/src/reports.ts`                                                                                 | Only a test uses it: it guards the address of the form against a typing mistake                            |
| The branches of open pull requests (41, 44, 48, 53, 54), `gm-315-folder-plan`, and `gm-326-status-filters` until 48 is merged | Work that is not in `main` yet                                                                             |
| All workflows, their three secrets and their permissions                                                                      | Each workflow is started by a push, a release, a day or another workflow, and each secret is read by a job |

## What it saves

| Group                          | Files | Size                                                                  |
| ------------------------------ | ----- | --------------------------------------------------------------------- |
| Pictures and the test database | 19    | 0.67 MB of 10.8 MB                                                    |
| The graph, if the owner agrees | 6     | 0.96 MB                                                               |
| Packages                       | 1     | 19 MB less to install for the phone app, on each PC and in each check |
| Both apps                      | 0     | Nothing: no unused thing is inside them                               |

The files stay in the history of git, so what every copy of the repository downloads (8 MB) hardly changes.
Documents have no dead links, and documents and comments name no file that is gone.
