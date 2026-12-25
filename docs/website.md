# The website

https://grabmux.app explains Grabmux and offers its installer. The code is in `website/`. The
rules are in [AGENTS.md](../AGENTS.md), and the look is in [design/README.md](design/README.md).

## Pages

| Address           | What it does                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `/`               | Says what Grabmux does, for whom, what it saves and what it leaves out                                                         |
| `/download`       | Offers the newest installer, and explains the Windows warning, the checksum, updates and removal. The same for the Android app |
| `/help`           | Guides, and a list of all messages of the app                                                                                  |
| `/help/<message>` | One answer for each message in `shared/src/failures.ts`                                                                        |
| `/releases`       | What is new in each published version, from GitHub                                                                             |
| `/reliability`    | The results of our own tests with real videos, also bad and older ones                                                         |
| `/privacy`        | What the website and the app do with data                                                                                      |
| `/terms`          | What Grabmux may be used for, no warranty, and its independence                                                                |
| `/licences`       | Grabmux, the programs it comes with, and the typefaces                                                                         |
| any other         | "This page does not exist", with status 404                                                                                    |

## Where the facts come from

| Fact                                           | Source                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Version, date, size, checksum, installer, news | GitHub's newest published releases, read by `website/scripts/prepare.ts`                    |
| Colours                                        | `desktop/src/renderer/src/styles.css`                                                       |
| Logo, icon and pictures                        | `docs/design` and `desktop/build/icon.ico`                                                  |
| Name, project address and feedback form        | `shared/src/app-info.ts`                                                                    |
| Results of the tests with real videos          | `website/src/content/reliability.json`, written by `npm run reliability-page` in `desktop/` |
| A problem that everyone has                    | `notice.json`, see [maintenance.md](maintenance.md)                                         |
| Titles and messages of the help                | `shared/src/failures.ts`                                                                    |
| Sites of yt-dlp, Deno and FFmpeg               | `desktop/engines.json`                                                                      |

Until the first Android version is published, the pages speak only of Windows. When it is, the same
pages offer both apps, without another change. The texts about Android are where `android` from
`website/src/lib/site.ts` is used.

The rest of the text is in `website/src/app` and `website/src/content`. Change `LEGAL_CHANGED` in
`website/src/lib/site.ts` whenever the privacy, terms or licence page changes.

## Work on it

It needs Node.js 22.18 or newer. In `website/`:

```
npm install
npm run dev
```

- `npm run build` writes the finished pages to `out/`. They ship no scripts:
  `scripts/static-only.ts` takes out the ones that Next.js adds, so that `vercel.json` can forbid
  every script.
- `npm run test:pages` opens the pages from `out/` with the headers of `vercel.json`. It checks
  each page at a width of 320 px, in light and dark, for accessibility, dead links and requests
  to other servers. It needs `npx playwright install chromium` once.
- To build without GitHub, set `SAVED_RELEASES` to `tests/saved-releases.json`. Never publish
  such a build.

## How it goes online

1. Vercel builds every change on `main` with `npm run deploy`, which runs the checks first. If a
   check fails, or GitHub gives no usable answer, the website that is online stays as it was.
2. Vercel skips changes that touch only the apps (`website/scripts/needs-build.ts`).
3. When a release is published, `.github/workflows/website-release.yml` asks Vercel to build
   again, so the new version appears. The secret address for this is the GitHub secret
   `WEBSITE_BUILD_HOOK`. Without it, the workflow fails and GitHub tells the owner by email.
4. Once a day the same workflow asks Vercel to look again, because a finished page cannot change by
   itself: a notice ends, or a test result becomes old. Vercel builds only if that happened.
5. Other branches get a test address that search engines are told to leave out.

To go back to an earlier website, open the project in Vercel, choose a deployment that worked and
then "Instant Rollback".

GitHub delivers the installers, so they do not count towards the limits of Vercel.
