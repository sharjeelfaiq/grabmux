# Search engines and AI answers

How https://grabmux.app stands in search, and what is measured again later. The tickets are GM-348 to
GM-428, and GM-292 is the overview. [website.md](website.md) explains the website itself.

Numbers from Search Console and Analytics are private. They never go into this repository, which is
public. The tracker says where the owner keeps them.

## Before the work of 2026-12-27

The website is online since 2026-12-24. This is what later numbers are compared with (GM-290).

| What                                     | On 2026-12-27                                                                                                                                  |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages in the sitemap                     | 45, all with status 200, their own canonical address, one main heading, and a title and description that no other page has                     |
| Pages that Google and Bing know          | Not known. Only Search Console and Bing Webmaster Tools can tell. Both search engines answer programs with a robot check or with other results |
| Found for "Grabmux" with one web search  | No page about Grabmux. Which search engine is behind that search is not known                                                                  |
| Descriptions of 130 to 155 characters    | 17 of 45                                                                                                                                       |
| Pages with facts for search engines      | 1 of 45, the home page                                                                                                                         |
| Links to a page from the texts of others | Most messages of the help, and six main pages, have one from a single page                                                                     |
| Speed as real visitors had it            | "No data" in PageSpeed Insights. Google shows it only for websites with many visitors                                                          |

### Speed and quality, measured in a laboratory

Lighthouse 13.9.1 on the PC of the owner, each page three times, the middle of the three. The four points
are speed, accessibility, best practices and SEO, each out of 100. Phone means a slow phone with a slow
connection, as Lighthouse imitates it. LCP is the time until the largest part is there: up to 2.5
seconds is good.

| Page              | Points on a phone  | LCP    | Points on a PC     | LCP    | Loaded on a PC |
| ----------------- | ------------------ | ------ | ------------------ | ------ | -------------- |
| `/`               | 100, 100, 96, 100  | 0.97 s | 100, 100, 100, 100 | 0.40 s | 245 KB         |
| `/download`       | 92, 100, 100, 100  | 0.97 s | 100, 100, 100, 100 | 0.32 s | 30 KB          |
| `/help`           | 100, 100, 100, 100 | 0.97 s | 100, 100, 100, 100 | 0.34 s | 31 KB          |
| `/help/bot-check` | 100, 100, 100, 100 | 0.97 s | 100, 100, 100, 100 | 0.33 s | 29 KB          |
| `/sites`          | 100, 100, 100, 100 | 0.97 s | 100, 100, 100, 100 | 0.32 s | 30 KB          |
| `/reliability`    | 100, 100, 100, 100 | 0.98 s | 100, 100, 100, 100 | 0.31 s | 29 KB          |
| `/releases`       | 100, 100, 100, 100 | 0.97 s | 100, 100, 100, 100 | 0.31 s | 30 KB          |
| `/privacy`        | 100, 100, 100, 100 | 0.97 s | 100, 100, 100, 100 | 0.31 s | 30 KB          |

- Nothing moves while a page loads: the layout shift (CLS) is 0 on each of them.
- PageSpeed Insights, on a computer of Google, gave the home page the same points on a phone on the same
  day, with an LCP of 0.9 seconds.
- The 96 are a mistake of Lighthouse. It compares the small picture for phones with the size of the
  large one. Measured in the browser, every picture has its right shape.
- The 92 come from 0.36 seconds in which the PC was busy with other work. That page has no script.
- INP, the time until a page answers a press, can only be measured with real visitors.

### Styles

Looked at on 2026-12-27 for GM-371: of the 254 rules for classes, eight are used by no page of the present
versions. Four of them belong to other states of the website: no published Android app, and a notice about
a known problem. One comes with the typeface, and three have 57 bytes together. Packed, the one style file
has 5 KB, so nothing was changed.

### Pictures on the home page

Measured on 2026-12-27 for GM-368, in the browser, for the six pictures of the three steps:

| Screen                      | Shown at                   | Points in the file for each needed one | All six as WebP | All six as AVIF |
| --------------------------- | -------------------------- | -------------------------------------- | --------------- | --------------- |
| Phone, 412 px, sharp screen | 372 px wide                | 0.4 to 0.7                             | 264 KB          | 176 KB          |
| PC, 1280 and 1920 px        | 810 px, the phone's 290 px | 1.5, on a sharp screen 0.7             | 342 KB          | 230 KB          |

No picture has more than twice the points that are needed, so there are no further sizes. AVIF is a third
smaller, and beside each other nobody sees a difference (quality 65, at least 38 dB). Browsers that do
not know it take WebP. Only the pictures of the first step load at once, the others when they are near.

## The rules that a test checks

`website/tests/search.spec.ts` reads every finished page before each merge (GM-427). It checks the
length of titles and descriptions, the canonical address, what is shown when a page is shared, the
order of the headings, the descriptions of pictures, the links from other pages, and the facts for
search engines. What still breaks a rule stands in its list `KNOWN`, with the ticket that takes it out.

## What people ask

Collected on 2026-12-27 for GM-392. The words stand here as people typed them. Sources:

- **Google** and **DuckDuckGo**: what each suggests while somebody types. The start that was typed is in
  brackets.
- **Issues**: the questions with the most answers at similar open-source apps on GitHub.
- Our own issues on GitHub have no question yet, and Search Console has no data yet. Its words are added
  later without numbers, because those are private.

"Yes" means that the published versions do it, Windows 1.6.0 and Android 1.0.0. The page is where the
answer stands today. "New" is a page that is planned.

### Which app

| Words                                         | Source                                           | Does Grabmux do it?                            | Page         |
| --------------------------------------------- | ------------------------------------------------ | ---------------------------------------------- | ------------ |
| open source youtube downloader windows        | Google (open source youtube downloader)          | Yes                                            | New (GM-288) |
| open source youtube downloader for windows 11 | Google (open source youtube downloader)          | Yes                                            | New (GM-288) |
| open source youtube downloader for android    | DuckDuckGo (open source youtube downloader)      | Yes                                            | New (GM-288) |
| youtube downloader android app github         | Google (youtube downloader android app)          | Yes                                            | New (GM-288) |
| free youtube downloader no ads                | DuckDuckGo (free youtube downloader no ads)      | Yes                                            | New (GM-288) |
| youtube downloader safe to use                | DuckDuckGo (youtube downloader without ads safe) | Yes: the code is open, the file can be checked | `/download`  |
| yt-dlp gui windows                            | Google and DuckDuckGo (yt-dlp gui windows)       | Yes                                            | New (GM-288) |
| yt dlp frontend for android                   | Google (yt-dlp android)                          | Yes                                            | New (GM-288) |
| yt dlp gui windows 7                          | Google (yt-dlp gui windows)                      | No: Windows 11 only                            | `/download`  |
| ytdlnis for windows                           | Google and DuckDuckGo (ytdlnis)                  | Yes: Grabmux is for both systems               | New (GM-288) |
| seal video downloader for windows             | DuckDuckGo (seal video downloader android)       | Yes: Grabmux is for both systems               | New (GM-288) |
| 4k video downloader alternative open source   | Google (4k video downloader alternative)         | Yes                                            | New (GM-288) |
| open source youtube downloader linux          | Google (open source youtube downloader)          | No                                             | None         |
| youtube downloader macos open source          | Google (open source youtube downloader)          | No                                             | None         |

### May I, and how do I save my own

| Words                                    | Source                                              | Does Grabmux do it?                                     | Page         |
| ---------------------------------------- | --------------------------------------------------- | ------------------------------------------------------- | ------------ |
| can you download your own youtube videos | DuckDuckGo (download my own youtube videos)         | Yes, if the video is public                             | New (GM-337) |
| how to download my own youtube videos    | DuckDuckGo (download my own youtube videos)         | Yes, if the video is public                             | New (GM-337) |
| how to save my own youtube video         | Google (how to save my own youtube video)           | Yes, if the video is public                             | New (GM-337) |
| is it legal to download youtube videos   | DuckDuckGo (is it legal to download youtube videos) | Partly: it says which videos, and gives no legal advice | `/terms`     |
| legal ways to download youtube videos    | DuckDuckGo (is it legal to download youtube videos) | Partly, as above                                        | `/terms`     |

### Choosing what is saved

| Words                                         | Source                                             | Does Grabmux do it?                 | Page         |
| --------------------------------------------- | -------------------------------------------------- | ----------------------------------- | ------------ |
| mkv or mp4 which is better quality            | Google and DuckDuckGo (mkv or mp4)                 | Yes: both hold the same picture     | New (GM-337) |
| mkv or mp4 for youtube videos                 | Google (mkv or mp4)                                | Yes                                 | New (GM-337) |
| download youtube video in 4k format           | Google (download video in 4k)                      | Yes, if the site offers it          | New (GM-337) |
| download youtube video with subtitles         | DuckDuckGo (download youtube video with subtitles) | Yes, beside the video or inside it  | New (GM-337) |
| download youtube video with english subtitles | DuckDuckGo (download youtube video with subtitles) | Yes, if the video has them          | New (GM-337) |
| open source youtube playlist downloader       | DuckDuckGo (open source youtube downloader)        | On Windows                          | New (GM-337) |
| Download a certain part of the video          | Issues (Seal, 396)                                 | On Windows                          | New (GM-337) |
| chapters marking support for youtube videos   | Issues (Seal, 342)                                 | Partly: single chapters, on Windows | New (GM-337) |
| Audio format preference for downloads         | Issues (Seal, 564)                                 | Yes: original, M4A or MP3           | New (GM-337) |

### Shorts and other sites

| Words                                               | Source                                              | Does Grabmux do it?                           | Page         |
| --------------------------------------------------- | --------------------------------------------------- | --------------------------------------------- | ------------ |
| how to save youtube shorts to pc                    | DuckDuckGo (how to save youtube shorts)             | Yes                                           | New (GM-337) |
| how to save youtube shorts in gallery on phone      | Google (how to save youtube shorts)                 | Yes, on Android                               | New (GM-337) |
| how to save youtube shorts on iphone                | Google (how to save youtube shorts)                 | No                                            | None         |
| how to download facebook videos to pc               | DuckDuckGo (how to download facebook video)         | Yes, sometimes with a sign-in                 | `/sites`     |
| how to download facebook videos to my phone storage | Google (how to download facebook video)             | Yes, on Android                               | `/sites`     |
| how to download instagram reels on pc               | DuckDuckGo (how to download instagram reel)         | Yes, often with a sign-in                     | `/sites`     |
| how to save tiktok video without watermark          | Google (how to save tiktok video without watermark) | No promise: Grabmux saves what the site gives | None         |
| save video from vimeo to computer                   | Google and DuckDuckGo (save video from vimeo)       | Yes, on Windows                               | `/sites`     |

### When something goes wrong

| Words                                                                 | Source                                             | Does Grabmux do it?                             | Page               |
| --------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------- | ------------------ |
| sign in to confirm you're not a bot yt-dlp                            | DuckDuckGo (sign in to confirm you're not a bot)   | Yes: it says what may help and promises nothing | `/help/bot-check`  |
| sign in to confirm you're not a bot vpn                               | DuckDuckGo (sign in to confirm you're not a bot)   | Yes, as above                                   | `/help/bot-check`  |
| youtube unable to download video data http error 403 forbidden        | Google (youtube download http error 403)           | Yes                                             | `/help/refused`    |
| Unable to download video subtitles: HTTP Error 429: Too Many Requests | Issues (yt-dlp, 13831)                             | Yes                                             | `/help/rate-limit` |
| download youtube video has no sound                                   | DuckDuckGo (youtube video no sound after download) | Yes: choose "Plays anywhere"                    | New (GM-337)       |
| av1 format not supported                                              | DuckDuckGo (av1 video not playing)                 | Yes: choose "Plays anywhere"                    | New (GM-337)       |
| .mkv instead of .mp4                                                  | Issues (Seal, 238)                                 | Yes                                             | New (GM-337)       |
| Video downloads get stuck at "thumbnail merging"                      | Issues (YTDLnis, 747)                              | Partly: what to do when joining fails           | `/help/merge`      |
| Downloaded Videos Not Visible to Other Applications                   | Issues (Seal, 681)                                 | Partly: where the files are on a phone          | New (GM-337)       |
| Question on permissions                                               | Issues (YTDLnis, 393)                              | Yes                                             | `/privacy`         |
| Instagram has stopped working                                         | Issues (YTDLnis, 1252)                             | Yes: the day of the last try                    | `/sites`           |
| unavailable video downloader                                          | DuckDuckGo (video unavailable download)            | No: what is gone cannot be saved                | `/help/removed`    |

### Left out on purpose

- Large words like "youtube to mp4", "youtube to mp3" and "youtube video downloader windows 11" (GM-288).
  Old and large websites hold them, and who types the first two wants a website that saves at once.
- "Without watermark", "without link" and everything with "online" or "extension": Grabmux does not do it
  or does not promise it.
- Private, paid and copy-protected videos. Grabmux never saves them, and no page may sound as if it did.

## What search shows for the main questions

Looked up on 2026-12-27 for GM-374, once each, without signing in, with the web search of the AI agent.
It shows results for the USA and does not say which search engine is behind it or in which order they
stand. So this says what kind of pages people get, and not who is first. Google's own page and Bing refuse
programs, and nobody went around that. The owner can look at them by hand.

| Question                                | What comes                                                              | What it means for us                                                              |
| --------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Grabmux video downloader                | Other programs, not one page about Grabmux                              | The name is not known yet. `/` and `/download` have to be found first (GM-088)    |
| open source youtube downloader android  | Projects on GitHub, F-Droid, SourceForge, articles about single apps    | The page on GitHub counts here (GM-421), then a page of our own (GM-288)          |
| yt-dlp gui windows                      | Lists of programs: SourceForge, Softpedia, AlternativeTo, VideoHelp     | Small websites can stand there. A page of our own fits (GM-288)                   |
| 4k video downloader alternative         | Almost only AlternativeTo                                               | A page cannot win this. An entry there can (GM-226)                               |
| youtube downloader without ads, safe    | Questions in Microsoft's forum, TechRadar's list                        | A page that shows how to check it fits (GM-288)                                   |
| open source youtube playlist downloader | Projects on GitHub and SourceForge, Microsoft's forum                   | A guide with steps fits, not a list (GM-337)                                      |
| download my own youtube videos          | YouTube's own help first, then many guides                              | A guide fits. It should name YouTube Studio first, because it is the official way |
| is it legal to download youtube videos  | Articles by magazines, some by lawyers                                  | Leave it out. We give no legal advice, `/terms` says our rule                     |
| mkv or mp4                              | Guides by Adobe and makers of video programs                            | Too large alone. It belongs into the guide about quality                          |
| download youtube video with subtitles   | Guides, small programs, forums                                          | A guide fits (GM-337)                                                             |
| download only a part of a youtube video | Guides by makers of programs, questions on GitHub                       | A guide fits (GM-337)                                                             |
| downloaded video has no sound, av1      | Microsoft's and Mozilla's forums, guides by makers of programs          | A short answer of our own fits (GM-337)                                           |
| sign in to confirm you're not a bot     | Forums and help pages of companies. Most ask about watching, not saving | `/help/bot-check` stays a help for our users. No new page                         |
| http error 403, yt-dlp                  | yt-dlp's issues, forums of Linux systems                                | `/help/refused` stays a help for our users. No new page                           |
| save tiktok video to phone              | Apps in Apple's store, TechRadar                                        | Leave it out. TikTok has its own button for it                                    |

The apps that came up most: 4K Video Downloader, Seal, YTDLnis, Parabolic, YoutubeDownloader by Tyrrrz,
Open Video Downloader, ClipGrab and yt-dlp-gui. Stacher came up only in the suggestions.

## One question for each page

For GM-373. Each page answers one question, and no two pages the same one. Before a new page is written,
it gets its line here.

| Page           | The one question                                                 | Words people use                  | What they expect    | Must not repeat it |
| -------------- | ---------------------------------------------------------------- | --------------------------------- | ------------------- | ------------------ |
| `/`            | What is Grabmux, and is it for me?                               | grabmux                           | The page of the app | `/download`        |
| `/download`    | Where do I get the real file, and how do I check and install it? | grabmux download, grabmux apk     | A button and steps  | `/`                |
| `/help`        | How do I use Grabmux?                                            | grabmux help, grabmux not working | A list of answers   | The guides         |
| `/sites`       | From which sites does it save, and what works there?             | grabmux instagram, grabmux vimeo  | A list              | `/help`            |
| `/reliability` | How often does it really work?                                   | does grabmux work                 | Numbers with a date | `/sites`           |
| `/releases`    | What is new in which version?                                    | grabmux changelog, grabmux 1.6.0  | A list with dates   | `/download`        |
| `/privacy`     | What does the app send, and to whom?                             | is grabmux safe, grabmux privacy  | Plain facts         | `/terms`           |
| `/terms`       | Which videos may I save?                                         | grabmux legal                     | The rule            | `/privacy`         |
| `/licences`    | What is inside Grabmux, and under which licence?                 | grabmux gpl, grabmux ffmpeg       | A list              | `/`                |

The pages `/help/<message>` each answer "What does this message mean, and what can I do?". The words are
the title of the message. People come to them from the app, so their addresses never change.

| Group                             | Pages                                                                                                                                                                                         | Does anybody search for it?                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| YouTube or the connection says no | `bot-check`, `rate-limit`, `refused`, `sign-in`, `region`, `age-check`, `withheld`                                                                                                            | Yes, with the words of YouTube or yt-dlp                                   |
| The video cannot be had           | `private`, `removed`, `unavailable`, `members-only`, `purchase`, `drm`, `not-public`, `live`, `not-live`, `upcoming`, `elsewhere`, `refused-site`, `story`, `no-video`, `no-files`, `preview` | Seldom, and often to get what Grabmux never saves. The answer stays honest |
| Something on the device           | `disk-full`, `folder`, `merge`, `check`, `engine`, `extraction`, `network`, `proxy`, `proxy-kind`, `home-address`, `password`, `wrong-password`, `unknown`                                    | Hardly. They make sense only with the app open                             |

All 36 stay in search (GM-361). A real search was found for five: `bot-check`, `refused`, `rate-limit`,
`merge` and `removed`, with the words in "When something goes wrong". For the other 31 none was found. They
do no harm: each has its own message and answer, and the two that are most alike, `rate-limit` with
`sign-in` and `disk-full` with `folder`, share 18% of their runs of three words. Somebody who has closed
the app finds the message again by its name. To be looked at again with the numbers of Search Console
(GM-426).

Planned pages. The questions above marked "New" belong to them:

| Page                              | The one question                                               | Must be published before                      | Must not repeat it |
| --------------------------------- | -------------------------------------------------------------- | --------------------------------------------- | ------------------ |
| yt-dlp with a window (GM-288)     | Is there an app with buttons for yt-dlp on Windows or Android? | Nothing                                       | `/licences`        |
| Without ads, open source (GM-288) | Which free downloader has no ads, and how can I check that?    | Nothing                                       | `/`                |
| AI apps and terminal (GM-288)     | How do I save a video from Claude or from the terminal?        | The Windows version that has both             | `/help`            |
| The guides (GM-337), each its own | How do I do this one thing?                                    | The version that has the function, and GM-266 | `/help`            |

The questions marked "New (GM-337)" become these guides: saving your own videos, quality and format,
subtitles, playlists and channels, a part or chapters, only the sound, Shorts on PC and phone, a file
without picture or sound, and where the files are on a phone.

### The order of the planned pages

For GM-393. First come questions for which search shows pages like ours, and pages that can go online with
the versions that are published today. No page goes online before the owner has read its text.

| Order | Page                                                                            | Why here                                                                        | Ticket |
| ----- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------ |
| 1     | yt-dlp with a window                                                            | Small projects and lists stand in the results, so a small website can too       | GM-288 |
| 2     | Saving your own videos                                                          | Many ask for it, it fits our rule, and YouTube itself gives no more than 720p   | GM-337 |
| 3     | Without ads, open source                                                        | Search shows lists there. Ours has to compare fairly, so it takes the most work | GM-288 |
| 4     | Quality and format, with MKV or MP4                                             | Mostly makers of paid programs answer it                                        | GM-337 |
| 5     | A file without picture or sound                                                 | People with a problem look for exactly these words                              | GM-337 |
| 6     | Only the sound                                                                  | Many ask, but large websites hold the words                                     | GM-337 |
| 7     | Subtitles, playlists and channels, a part or chapters, Shorts, files on a phone | One after the other, as the numbers of GM-290 show                              | GM-337 |
| 8     | AI apps and terminal                                                            | Waits for the published Windows version that has both                           | GM-288 |

Pages 2 and 4 to 7 also wait for GM-266, because they show the new layout. The pace is what the owner can
read: proposed are two texts a week, so the first six pages take three weeks. There is no blog, unless the
owner decides otherwise (GM-391).

### Ten addresses to look at first

For GM-426. In this order in "URL Inspection" of Search Console, because these pages answer what people
search for. The numbers of Search Console stay out of this file.

1. https://grabmux.app/
2. https://grabmux.app/download
3. https://grabmux.app/help
4. https://grabmux.app/sites
5. https://grabmux.app/reliability
6. https://grabmux.app/privacy
7. https://grabmux.app/help/bot-check
8. https://grabmux.app/help/refused
9. https://grabmux.app/help/rate-limit
10. https://grabmux.app/releases
