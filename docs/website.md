# The website

https://grabmux.app explains Grabmux and offers its installer. The code is in `website/`. The
rules are in [AGENTS.md](../AGENTS.md), and the look is in [design/README.md](design/README.md).

## Pages

| Address           | What it does                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `/`               | Says what Grabmux does, for whom, what it saves and what it leaves out                                                         |
| `/download`       | Offers the newest installer, and explains the Windows warning, the checksum, updates and removal. The same for the Android app |
| `/docs`           | The quick start, and the side bar with all guides, which every page of the docs has                                            |
| `/docs/<guide>`   | One guide for each function, from `website/src/content/guides`                                                                 |
| `/docs/messages`  | A list of all messages of the app                                                                                              |
| `/help/<message>` | One answer for each message in `shared/src/facts/problems/failures.ts`. The apps open these addresses, so they stay            |
| `/about`          | Who makes Grabmux and why, in the owner's words. Only the owner changes them (GM-395)                                          |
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

## Written ahead

The pages describe functions that no published version has yet (GM-266, GM-337), and hide them until then.

- `website/src/lib/functions.ts` lists every function with its first version for Windows and for Android.
  `has('watch')` asks whether one is published anywhere, and `hasOn` asks about one system. A guide names its
  function under `needs`, and so can a single heading of it.
- If only one of the two apps has it, `forNow('watch')` writes "For now, only on Windows." behind the line.
- `planned('GM-...')` marks what is still being built. It stays hidden whatever version comes. When the code
  is there, compare the guide with it, correct what turned out differently, and take the word out.
- `website/src/lib/names.ts` holds the names of buttons that differ between the versions before and after the
  new look, and those that the tickets have decided and the apps do not have yet (`NAMES_TO_COME`). A test
  compares every name in the guides with the code of the apps, and says when one is no longer to come.
- To see the pages as they will be with the next versions, build them with
  `SAVED_RELEASES=tests/saved-next-releases.json`. `SHOW_ALL=1` also shows what is planned. GitHub tests all
  three.

The rest of the text is written only once, in the page that shows it: `website/src/app/<address>/page.tsx`,
`website/src/content/guides` for the guides, and `website/src/content/problems.ts` for the answers to the
messages. Change `LEGAL_CHANGED` in `website/src/lib/site.ts` whenever the privacy, terms or licence page
changes.

## Small rules for every page

The owner's list of 20 details was compared with the website on 2027-01-02 (GM-639 to GM-646). What was missing is built, and
tests hold it:

| What                                                                                                                                                                           | Test                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| Corners come from the table in `app.css`: 4 for small parts inside others, 8 for what can be pressed, 12 for groups and pictures, 20 for large panels                          | `tests/corners.test.ts` |
| What can be pressed answers a mouse with a colour or a line. Nothing moves, and a finger leaves nothing behind                                                                 | `tests/mouse.spec.ts`   |
| The open page is marked in the footer too                                                                                                                                      | `tests/footer.spec.ts`  |
| No title has a single word alone on its last line                                                                                                                              | `tests/titles.spec.ts`  |
| A press on a link inside a page glides to its heading. With less motion, with the keyboard and from an address it is there at once                                             | `tests/glide.spec.ts`   |
| Lines stay where they are when the typeface comes late. Such a page keeps the letters it began with, and the next one has Google Sans. Only the start page changes its letters | `tests/pages.spec.ts`   |
| "Open in Grabmux" says "Opening" for two seconds, and never that the app is open                                                                                               | `tests/pages.spec.ts`   |

Four things answer a press or a jump (GM-638), only with the styles in `answers.css` and `home.css`. `tests/answers.spec.ts`
holds them, and with less motion each is at its end at once:

- **A press**: buttons, links in the bar, questions and switches are a little darker as long as they are pressed.
- **A jump**: the heading or row has the ground Chosen until the page is there, and loses it in 1.6 seconds. With less motion, a line stands beside it.
- **The switch PC and Phone**: its mark glides to the chosen side.
- **"On this page"**: it opens and closes softly, like the questions. Older browsers open it at once.

The bar at the top does not stay and does not shrink: the owner decided it on 2026-12-31 (GM-507).

## Write a guide

A guide is an entry in one of the files in `website/src/content/guides`: its place in the side bar, what
people type to find it, its sections and what helps next. The side bar, the search, "On this page", the
sitemap and the facts for search engines follow from it. When its text changes, write the day into
`changed`. The pieces for the text are in `website/src/components/guide-parts.tsx`:

| Piece          | What it is for                                                           |
| -------------- | ------------------------------------------------------------------------ |
| `Press`        | The name of a button or line, exactly as in the app. A test compares it  |
| `To`           | The way to a place in the settings, from `names.ts`                      |
| `On`, `Only`   | What differs between the PC and the phone, and what only one of them has |
| `If`           | A sentence that needs a function                                         |
| `Know`         | What the reader has to know first, once or twice in a guide at most      |
| `Permission`   | The rule about videos of other people                                    |
| `Code`,`Table` | A command with Copy, and a small table                                   |

What the apps do not have yet stands in the guides too, behind `planned('GM-...')` in
`website/src/lib/functions.ts`. Visitors do not see it. A build with `SHOW_ALL=1` shows it with "Planned" beside
its name. When a ticket is finished, take `planned` away.

A picture of the apps is one of `SHOTS` in `website/src/lib/shots.ts`. It is in `website/pictures/pc` and
`website/pictures/phone`, in light and dark.

The sitemap needs no work. Each build ends with `website/scripts/sitemap.ts`, which finds all finished
pages that search engines may show, so a new page is in `sitemap.xml` and a removed one is not (GM-355).
For the day of the last change, it compares the words of each page with the page that is online at that
moment: if they are the same, the day stays, and if not, it is today. The legal pages name their day
themselves. If the website does not answer, the day is left out and the build goes on.

From the same pages, the build writes `llms.txt`, a short list for AI tools with the title and the
description of each main page (GM-416). Google ignores such files, and nobody knows how many others read it.

## The story on the start page

The two lines of the logo tell what Grabmux does. `src/script/story.ts` moves the scene with the scrolling,
and `src/script/scene.js` draws it in WebGL 1, by hand and without a library.

- It loads after the words and only when it can be drawn, about 200 KB with its pictures. It draws only while
  somebody scrolls or moves the mouse, and rests after 4.4 seconds. A slow device gets fewer pixels.
- The first still picture stands there until the scene is drawn. The scene begins with the same view, so nothing
  jumps (GM-500).
- Without a script or WebGL, in a low window, and where less motion is wanted, still pictures of the same
  scene stand beside the same words.
- What lies on its surfaces is in `website/pictures/start`: `3d-*` for the scene, `still-*` for the pictures
  in its place. After a change of the look of the apps, both are made again.

## Open in Grabmux

The field on the home page hands a link to the app on the same device.

1. The script checks the link with `shared/src/facts/sites/video-link.ts` and explains a wrong one in the words
   of the app.
2. On Windows it opens `grabmux://open/<link>`. On Android it opens an `intent:` address, which leads
   to the download page if the app is missing and the browser understands it.
3. On any other device it says where Grabmux runs.

A website cannot know whether an app is installed, so the way to the download always stands below. The
form itself is never sent, which `form-action 'none'` in `vercel.json` makes sure of.

## After a press on Download

The next steps open below the button on `/download` (GM-637). Without the script, the page and the download
work as before.

- `src/script/download.ts` copies the steps from the row `#warning` or `#android-install`, so their text is
  written once. On an Android phone it leaves out the step about opening the page on the phone.
- It says "Your browser is getting the file", and never that the file is there, because a page cannot know that.
- It sends nothing, loads nothing, keeps nothing and sets no cookie.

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
  scripts that Next.js adds, and adds our own from `src/script/`: `home.js` on the start page, `docs.js` on
  the pages with the side bar, `download.js` on `/download`, and `connect.js` on `/connect`. While visits
  are counted, all pages but `/connect` also have `visits.js`. `vercel.json` forbids every script
  elsewhere, so a new page with the side bar needs its address there.
- `npm run test:pages` opens the pages from `out/` with the headers of `vercel.json`. It checks
  each page at a width of 320 px, in light and dark, for accessibility, dead links and requests
  to other servers. It also uses each page with the keyboard alone, measures how fast it appears on
  a phone with a slow connection, and reads the security headers. It needs
  `npx playwright install chromium` once. With `VISITS_TEST_ID` for the build and the tests, it also
  checks the question about counting visits. GitHub repeats it with the engines of Firefox and Safari.
  `tests/search.spec.ts` checks what search engines read, see [search.md](search.md).
- To build without GitHub, set `SAVED_RELEASES` to
  `tests/saved-windows-release.json,tests/saved-android-release.json`. Never publish such a build.
- `LOOKS=1 npx playwright test looks` takes pictures of the main pages on a phone and a PC, in light and dark,
  and puts them in `test-results/looks`.

## How it goes online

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
5. Other branches get a test address that asks for a sign-in at Vercel, and that search engines are
   told to leave out.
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
