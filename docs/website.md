# The website

https://grabmux.app explains Grabmux and offers its installer. The code is in `website/`. The
rules are in [AGENTS.md](../AGENTS.md), and the look is in [design/README.md](design/README.md).

## Pages

| Address           | What it does                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `/`               | Says what Grabmux does, for whom, what it saves and what it leaves out                                                         |
| `/download`       | Offers the newest installer, and explains the Windows warning, the checksum, updates and removal. The same for the Android app |
| `/help`           | Guides, and a list of all messages of the app                                                                                  |
| `/help/<message>` | One answer for each message in `shared/src/facts/problems/failures.ts`                                                         |
| `/releases`       | What is new in each published version, from GitHub                                                                             |
| `/sites`          | What works on each site, from `shared/src/facts/sites/site-list.ts`                                                            |
| `/reliability`    | The results of our own tests with real videos, also bad and older ones                                                         |
| `/privacy`        | What the website and the app do with data                                                                                      |
| `/terms`          | What Grabmux may be used for, no warranty, and its independence                                                                |
| `/licences`       | Grabmux, the programs it comes with, and the typeface                                                                          |
| any other         | "This page does not exist", with status 404                                                                                    |

## Where the facts come from

| Fact                                           | Source                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Version, date, size, checksum, installer, news | GitHub's newest published releases, read by `website/scripts/prepare.ts`                    |
| Number of downloads, from 1,000 on             | The same answer of GitHub, counted by `website/src/lib/downloads.ts`                        |
| Colours                                        | `desktop/src/renderer/src/styles.css`                                                       |
| Logo, icon and pictures                        | `docs/design` and `desktop/build/icon.ico`                                                  |
| Name, project address and feedback forms       | `shared/src/app-info.ts`                                                                    |
| Results of the tests with real videos          | `website/src/content/reliability.json`, written by `npm run reliability-page` in `desktop/` |
| What works on each site                        | `shared/src/facts/sites/site-list.ts`, which the apps show too                              |
| A problem that everyone has                    | `notice.json`, see [maintenance.md](maintenance.md)                                         |
| Titles and messages of the help                | `shared/src/facts/problems/failures.ts`                                                     |
| Sites of yt-dlp, Deno and FFmpeg               | `desktop/engines.json`                                                                      |

The name and address behind "Made by" in the footer are `MAKER` in `website/src/lib/site.ts` (GM-289).

Until the first Android version is published, the pages speak only of Windows. When it is, the same
pages offer both apps, without another change. The texts about Android are where `android` from
`website/src/lib/site.ts` is used.

The same goes for TikTok, Facebook and Instagram, for the field "Open in Grabmux", and for the pictures
and button names of the new design: they appear with the version in `SITES_SINCE` in
`website/src/lib/releases.ts`, because an older app has none of it.
The Android app has all of it since its first version. While Windows does not, `isAndroidAhead` in
`website/src/lib/site.ts` is true, and the pages say what only the phone can do.
To see the pages as they will be, build them with `SAVED_RELEASES=tests/saved-next-releases.json`.

The rest of the text is written only once, in the page that shows it: `website/src/app/<address>/page.tsx`,
`website/src/app/page.tsx` for the home page, and `website/src/content/problems.ts` for the answers
to the messages. The owner approved the whole text on 2026-12-24. Change `LEGAL_CHANGED` in
`website/src/lib/site.ts` whenever the privacy, terms or licence page changes.

The sitemap needs no work. Each build ends with `website/scripts/sitemap.ts`, which finds all finished
pages that search engines may show, so a new page is in `sitemap.xml` and a removed one is not (GM-355).
For the day of the last change, it compares the words of each page with the page that is online at that
moment: if they are the same, the day stays, and if not, it is today. The legal pages name their day
themselves. If the website does not answer, the day is left out and the build goes on.

From the same pages, the build writes `llms.txt`, a short list for AI tools with the title and the
description of each main page (GM-416). Google ignores such files, and nobody knows how many others read it.

## Open in Grabmux

The field on the home page hands a link to the app on the same device.

1. The script checks the link with `shared/src/facts/sites/video-link.ts` and explains a wrong one in the words
   of the app.
2. On Windows it opens `grabmux://open/<link>`. On Android it opens an `intent:` address, which leads
   to the download page if the app is missing and the browser understands it.
3. On any other device it says where Grabmux runs.

A website cannot know whether an app is installed, so the way to the download always stands below. The
form itself is never sent, which `form-action 'none'` in `vercel.json` makes sure of.

## Connect with a PC

`/connect` is for sending videos between a phone and a PC (GM-283). No page leads to it, and search
engines leave it out. Grabmux on a PC shows a code with the address `https://grabmux.app/connect#...`,
and the camera of the phone opens it.

- With Grabmux on the phone, Android opens the app and not the page. For that,
  `/.well-known/assetlinks.json` names the app and the fingerprint of its release certificate,
  the one in `mobile/scripts/release/certificate-sha256.txt`.
- Otherwise the page opens. `src/script/connect.ts` looks at the code and puts `grabmux://connect/...`
  behind the button. Such an address only makes the app ask the user.
- The code says where the PC is in the home network, and holds the fingerprint of its certificate.
  None of it is a secret. It stands behind `#`, and a browser never sends that part.

## Counting visits

The website can count visits with Google Analytics, but only those of people who allow it (GM-291). It is
off until `website/src/content/visits.json` has a measurement ID. Without one, the pages, the headers and
the privacy page are as if it did not exist.

- `src/script/visits.ts` asks once, at the bottom of the window. The answer stays in the browser, and
  "Cookie choice" in the footer changes it.
- Before "Allow", after "No thanks" and with Global Privacy Control, nothing is loaded from Google, no
  cookie is set and nothing is sent. Google calls this the
  [basic consent mode](https://developers.google.com/tag-platform/security/concepts/consent-mode).
- After "Allow", Google hears of the page, the name of the website before it, and presses on the two
  downloads (`download_windows` and `download_android`). The page is the address that it names itself,
  never the one in the address bar. Only a short `utm_source` is taken from there.
- `vercel.json` allows the addresses of Analytics on every page but `/connect`. `google.com`, which
  Google also lists, is left out, because only signals for advertising go there.
- Test versions, builds on a PC and copies of the website at other addresses count nothing. Pages that do
  not exist have no such script, because their address can hold anything.

### Switch it on

The owner approves the question and the privacy page first. To see them, build with
`VISITS_TEST_ID=G-TEST000000` and open the pages with `node tests/serve.ts`.

1. In Google Analytics, create a property with a web data stream for `https://grabmux.app`.
2. In the data stream, switch **Enhanced measurement** off. Otherwise Google's script also counts links to
   other websites, scrolling and forms, which the privacy page does not name.
3. Under Admin, Data collection, leave **Google signals** and the collection of data that users provide off.
   Under Data retention, choose **2 months** for events and for users.
4. In `website/`, run `npm run count-visits -- G-XXXXXXXXXX` with the ID of the stream. It writes the ID,
   the day for the privacy page and the headers. Bring this to `main` with a pull request.
5. Open https://grabmux.app, choose "Allow", and look at Realtime in Google Analytics. The console of the
   browser (F12) should name no address that was refused. If it does, the headers need another look.
6. Under Admin, Product links, connect Search Console. It shows clicks from Google without cookies.

`npm run count-visits -- off` takes all of it back.

## Work on it

At the top of the repository, `npm run setup -- website` installs it, `npm run website` starts it and
`npm run check` checks it. In `website/` there are two more commands:

- `npm run build` writes the finished pages to `out/`. `scripts/static-only.ts` takes out the
  scripts that Next.js adds, so that `vercel.json` can forbid every script. Only two pages may
  run one: the home page `open-in-app.js`, and `/connect` its
  `connect.js`. The same program makes both from `src/script/`. While visits are counted, all pages
  but `/connect` also have `visits.js`.
- `npm run test:pages` opens the pages from `out/` with the headers of `vercel.json`. It checks
  each page at a width of 320 px, in light and dark, for accessibility, dead links and requests
  to other servers. It also uses each page with the keyboard alone, measures how fast it appears on
  a phone with a slow connection, and reads the security headers. It needs
  `npx playwright install chromium` once. With `VISITS_TEST_ID` for the build and the tests, it also
  checks the question about counting visits. GitHub repeats it with the engines of Firefox and Safari.
  `tests/search.spec.ts` checks what search engines read, see [search.md](search.md).
- To build without GitHub, set `SAVED_RELEASES` to `tests/saved-releases.json`. Never publish
  such a build.

## How it goes online

**Since 2026-12-31 nothing goes online by itself.** The owner decided it, because the builds used up what the plan of
Vercel pays for. The website is published only when the owner asks for it.

- The project on Vercel is no longer connected to GitHub, so Vercel does not hear of a merge at all. Should somebody
  connect it again, `git.deploymentEnabled` and `ignoreCommand` in `website/vercel.json` still stop each build.
- The workflow `website-release.yml` is switched off on GitHub, so neither a new release nor the daily look asks for a
  build. After a release, the website shows the version before it until the owner asks.
- To publish, build on the PC and send only the finished files, in `website/`: `npx vercel pull --environment=production`,
  `npx vercel build --prod`, then `npx vercel deploy --prebuilt --prod`. This should use almost no build time of the
  plan. It was not tried yet.
- To go back to the way below: take `git` out of `vercel.json`, set `ignoreCommand` to
  `node scripts/needs-build.ts`, and connect the project again with `npx vercel git connect`. The address that starts a
  build went away with the connection. Make a new one in Vercel (Settings, Git, Deploy Hooks, for `main`), put it into the
  GitHub secret `WEBSITE_BUILD_HOOK`, and switch the workflow on with `gh workflow enable website-release.yml`.

The way before that day:

1. Vercel builds every change on `main` with `npm run deploy`, which runs the checks first. If a
   check fails, or GitHub gives a wrong answer, the website that is online stays as it was. The daily
   build of point 4 then tries that change again.
   GitHub answers only 60 questions an hour from one address, and Vercel shares its addresses with
   many others. If it refuses, the build takes the versions from https://grabmux.app/releases.json,
   which each build writes (`website/scripts/ask-releases.ts`, GM-434). So no version gets older.
   Vercel does not run `npm run test:pages`, because it has no browser. GitHub runs it for every
   branch, but does not hold Vercel back. So push a change to its own branch first, and bring it to
   `main` only when "Website checks" is green.
2. Vercel skips changes that touch only the apps (`website/scripts/needs-build.ts`).
3. When a release is published, `.github/workflows/website-release.yml` asks Vercel to build
   again, and waits until the download page offers the new version. The secret address for this is
   the GitHub secret `WEBSITE_BUILD_HOOK`. It asks again after 5 and 10 minutes. If the secret is
   missing, or the version does not appear within 15 minutes, the workflow fails and GitHub tells the
   owner by email.
4. Once a day the same workflow asks Vercel to look again, because a finished page cannot change by
   itself: a notice ends, or a test result becomes old. Vercel builds only if that happened.
5. Other branches are not built by Vercel. The setting `previewDeploymentsDisabled` of the project has
   been on since 2026-12-31, because the test addresses of app branches used most of the build time that
   the plan pays for. GitHub builds and tests the website for every branch. To look at a branch, build it on
   the PC with `npm run build`.
6. Vercel also shows `main` at `grabmux.vercel.app`. `redirects` in `vercel.json` leads every page
   from there to the same page of https://grabmux.app, so that no second copy appears in search
   (GM-350). The rule needs `/:path(.*)`: with `/:path*`, Vercel leaves out the start page.
   An address that is wrong in several ways needs one redirect for each: first to `https`, then from
   `www` to `grabmux.app`, then without the slash at the end. The first two are done before
   `vercel.json` is read, and the slash goes before our own rules, so they cannot be joined (GM-351).
7. Once a day, `.github/workflows/tell-search.yml` compares the sitemap that is online with the one it
   sent last, and tells Bing and the other search engines of [IndexNow](https://www.indexnow.org) which
   pages are new, changed or gone (GM-417). Google does not take part. Nothing is sent when nothing
   changed, and nothing from a visitor's browser. If the service does not answer, the website is not
   affected, and the next day tries again. The key in `website/src/lib/index-now.ts` is public and is
   no password: it only shows that the message comes from this website.

## Go back to an earlier website

1. Open the project in Vercel and choose "Instant Rollback" on the tile of the production
   deployment.
2. Choose a deployment that worked and confirm. It is online within seconds.
3. **From then on, Vercel no longer puts changes on `main` online, and no new Grabmux version
   either.** When the fault is corrected on `main`, choose "Manage" on the same tile and promote the
   newest deployment. This also turns the automatic way on again.

Not tried yet. [Vercel's guide](https://vercel.com/docs/instant-rollback) has pictures of each step.

## Limits of the hosting

The plan is under Settings, Billing, in Vercel. As read on 2026-12-25:

|                         | [Hobby](https://vercel.com/docs/plans/hobby) (free)                                 | [Pro](https://vercel.com/docs/plans/pro-plan) (paid)                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Requests in a month     | 1 million                                                                           | 1 million                                                                                                                        |
| Data in a month         | 100 GB                                                                              | 1 TB                                                                                                                             |
| Builds in a day         | 100                                                                                 | 6,000                                                                                                                            |
| Builds by the hook      | 60 in an hour                                                                       | 60 in an hour                                                                                                                    |
| When a limit is reached | Vercel can pause the website. It usually takes 30 days and does not go on by itself | With the [flat rate](https://vercel.com/docs/pricing/flat-rate-cdn), the next month costs more. Without it, each use costs money |

A first visit to the home page needs about 8 files and 0.2 MB, so requests are the limit that is
reached first, after roughly 100,000 such visits in a month. GitHub delivers the installers, so they
do not count.

## How fast it answers

Measured on 2026-12-27 on six continents, about three times on each, for GM-367. The first byte of the
start page came 0.02 to 0.52 seconds after the connection stood, that of a picture after 0.03 to 0.53.
Vercel keeps the files near the visitor, and fetches them from further away for the first visitor of a
place. With the name lookup and the connection, the slowest was Lagos with 1.2 seconds, half of it for the
name.

- **Pages, pictures and icons** are kept by the browser, which asks each time whether they are still the
  same. The answer is empty then. Pictures keep their name when they change, so any longer time would show
  old pictures after a new version. They are only on the start page, so little would be won.
- **Style and typeface** have a new name after each change, and are kept for a year.

## Last check

Before the website went online on 2026-12-24, and again on 2026-12-25 (GM-086):

| What                                                                                                              | How                                                                            |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| WCAG 2.2 AA as far as a program can tell, in light and dark, at 320 px                                            | `npm run test:pages`, every page, in the engines of Chrome, Firefox and Safari |
| Every link reached with Tab, in order and with a visible outline                                                  | The same, without Safari's engine                                              |
| Largest Contentful Paint within 2.5 seconds and layout shift at most 0.1, on a slow phone                         | The same, only in Chrome's engine                                              |
| No scripts but those above, nothing from other servers before a visitor allows it, strict headers                 | The same                                                                       |
| All pages open on https://grabmux.app, with the version, size, checksum and installer that GitHub has             | By hand                                                                        |
| The installer from the download button has the checksum on the page                                               | By hand                                                                        |
| Every name in quotes is written as in the app                                                                     | `npm test`                                                                     |
| Every number and limit is the one in the app: 100 links, three more attempts, servers, the uninstaller's question | By hand                                                                        |

Lighthouse has tried eight kinds of pages on 2026-12-27, see [search.md](search.md).

On 2026-12-27 twelve kinds of pages were measured at 320, 360 and 412 px (GM-364): nothing scrolls sideways,
no text is smaller than 14 px, nothing covers a button, and links lower than 24 px have enough room around
them. The tests check the first two and the last one at 320 px.

Still to be done by a person: a screen reader, the real Safari, Edge and Firefox, and a real phone.
