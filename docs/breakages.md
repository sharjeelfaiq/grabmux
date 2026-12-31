# Breakages of the sites

When a site changes, people cannot save from it until yt-dlp has a repair and the repair is in a version. This page says
how long that took for the 17 sites, from 2024-12-30 to 2026-12-30. It is there to judge whether Preview, a notice or a
repair of our own helps, and how much.

[breakages.json](breakages.json) is the list, and `npm run breakages` in `desktop/` counts it. Everybody gets the same
numbers, because it uses the list and no clock. [Look at every site](maintenance.md#look-at-every-site-once-a-month)
says who adds a line and when.

**The owner looks at this table before a number of it is used in a public text.**

## The result

| Year | Site        | Full | Stable | Preview | Partial | Stable | Preview |
| ---- | ----------- | ---: | -----: | ------: | ------: | -----: | ------: |
| 2024 | All         |    0 |    0.0 |     0.0 |       0 |    0.0 |     0.0 |
| 2025 | YouTube     |    8 |   13.6 |     5.6 |      10 |   95.2 |    55.7 |
| 2025 | TikTok      |    0 |    0.0 |     0.0 |       2 |    9.1 |     6.0 |
| 2025 | Vimeo       |    1 |   11.5 |     2.5 |       3 |  134.5 |   127.0 |
| 2025 | Twitch      |    3 |    2.3 |     1.6 |       0 |    0.0 |     0.0 |
| 2025 | Pinterest   |    1 |   17.5 |     1.5 |       0 |    0.0 |     0.0 |
| 2025 | All         |   13 |   44.9 |    11.1 |      15 |  238.8 |   188.6 |
| 2026 | YouTube     |    1 |    1.5 |     0.0 |      12 |  141.2 |    73.7 |
| 2026 | TikTok      |    1 |    9.5 |     8.0 |       2 |  129.6 |   125.8 |
| 2026 | Facebook    |    0 |    0.0 |     0.0 |       1 |   42.5 |    39.2 |
| 2026 | Instagram   |    2 |   99.3 |    93.3 |       0 |    0.0 |     0.0 |
| 2026 | Reddit      |    1 |   10.2 |    10.2 |       0 |    0.0 |     0.0 |
| 2026 | Dailymotion |    0 |    0.0 |     0.0 |       1 |   43.3 |    41.5 |
| 2026 | Twitch      |    2 |  115.9 |     1.0 |       0 |    0.0 |     0.0 |
| 2026 | Kick        |    2 |   94.0 |    93.9 |       0 |    0.0 |     0.0 |
| 2026 | Snapchat    |    1 |   46.5 |    46.5 |       0 |    0.0 |     0.0 |
| 2026 | SoundCloud  |    0 |    0.0 |     0.0 |       1 |   29.3 |    29.3 |
| 2026 | Bandcamp    |    0 |    0.0 |     0.0 |       3 |  147.0 |   138.5 |
| 2026 | All         |   10 |  376.8 |   253.0 |      20 |  533.0 |   448.0 |

- **Full** and **Partial** are how many breakages began in that year. The columns behind them are the days that were
  lost with the stable versions of yt-dlp and with Preview.
- A day with two breakages of one site counts once. If one of them is full, it is a day of "Full" only. The days of the
  sites are added up, so a year can have more than 365.
- Sites without a line had no breakage that fits the rule. The line for 2024 has two days.
- These are the days of yt-dlp and not of Grabmux. Its first version came out at the end of December 2026. For Snapchat and
  the stories of Instagram it has files of its own ([sites.md](sites.md)), and they are not counted here.

What stands out:

- Every repair of a full breakage was in a Preview within a day after yt-dlp took it. Clips of Twitch
  show it best: 116 days with stable versions in 2026, and 1 day with Preview.
- Preview does not help while yt-dlp has not taken a repair. Recordings of Kick waited 91 days, 85 of them with a
  proposed repair that everybody could see.
- 141 of the 377 full days of 2026 are from three breakages that were still open on the last day.

## The rule

A breakage is in the list when all of this is true:

1. **A function that Grabmux names fails.** They are in `shared/src/facts/sites/site-list.ts`. Comments, wrong details
   like a title, or another language than expected do not count, and neither does a fault that comes only with a special
   option of yt-dlp.
2. **There is a public report** in yt-dlp's project from the time of the list, or Grabmux saw the fault in the monthly
   look. A report from before does not count, also when its repair came later.
3. **It is confirmed.** yt-dlp took a repair for it. While it is open, a second person, a maintainer or a proposed repair
   has to confirm it.
4. **The reason is not a sign-in or a bot check.** This means that people need an account, or that only people with an
   account have the fault. While there is no repair and an account helps, it stays out. A check page that yt-dlp gets past
   without the person counts as a change of the site.
5. **The reason is known.** Something that fails now and then, works when tried again, and has no known change behind it
   stays out.

**Full** means that the function fails for most public videos. **Partial** means that a part is hit: one kind of video,
some countries or connections, a change that not everybody has yet, or only the better qualities. The words of the
report, of the maintainers and of the repair decide this. If they say nothing, the code that was repaired does: full if
every video goes that way, or if yt-dlp takes that way first.

**One line or two:**

- A later repair is another try of the same breakage if it says that it corrects the first one and the same function
  still failed. The last try ends the breakage.
- With a report of its own it is a breakage of its own. This is also so when a first repair brought back only a part.
- A fault that only Preview had gets `onlyPreview`. It counts for Preview and not for the stable versions.

## The times

| Field              | What it is                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `reports`          | The first reports in yt-dlp's project                                                                                                |
| `reported`         | When the first of them was written. A day without a time counts as its noon in UTC                                                   |
| `noticed`          | When Grabmux saw it, or null                                                                                                         |
| `repairs`          | Every try, the oldest first. One that is only proposed has null for what did not happen yet                                          |
| `ready`            | When the repair was public: the first change in it. Null if that work is older than the fault                                        |
| `approved`         | When yt-dlp took it                                                                                                                  |
| `preview`,`stable` | The first versions with it. A Preview has its time in its name. The times of the stable ones are at the top: the last change in each |
| `unsure`           | `scope`: full or partial was judged from the code or is in doubt. `repair`: nobody wrote that this repair ended it                   |

A breakage begins with the earliest of `reported`, `noticed` and `ready`, because a repair can come before the report. It
ends with the version that has the last repair. An open one counts until the end of the last day, which is `to` at the
top of the list. After each look at yt-dlp's project this day moves on, and the days of open ones grow with it.

All times are UTC.

## How it was applied

On 2026-12-31, all 314 changes of yt-dlp to the files of the 17 sites since 2024-12-29 were gone through, with some changes to
its shared code. 58 breakages are in the list. The report behind a change was read, except where the title already said
enough: something new, a clearer error message, only details, or tidying up. For most sites a web search looked for
reports without a repair.

- The times of repairs and versions come from the history of yt-dlp and from the names of its versions.
- The pages with the reports showed only the day. So `reported` has no time in these lines, and one that was repaired on
  the same day can be wrong by half a day.
- The files of a version are on GitHub some minutes to a few hours after the time that is used here.
- GitHub's own list of open reports could not be read, and about a dozen reports from the searches were not opened. An open
  breakage can be missing.

## What is uncertain

How long a breakage lasted is known well. What counts as one is a choice, and these choices change the result most:

| Choice                                                                                                            | If it were the other way                                               |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| yt-dlp read the pages of Vimeo only with an account from 2025-07-23 to 2026-01-29 and again since 2026-07-20. Out | About 162 more full days in 2025 and 192 in 2026, with stable versions |
| Reddit asks many people for an account since 2026-10-19, issue 17856. Out                                         | Up to 73 more days in 2026                                             |
| Stories of Instagram are in, because they fail also with the sign-in that they need                               | 93 full days fewer in 2026                                             |
| Snapchat is full, because every video failed for those who wrote. It is open                                      | 47 full days fewer in 2026 if it were partial                          |
| Videos of TikTok that fail now and then, issues 10919 and 12574, have no known reason. Out                        | About 282 more partial days in 2025                                    |
| "The page needs to be reloaded" on YouTube, issue 17389, came first and mostly with an account. Out               | Up to 96 more partial days in 2026                                     |
| Subtitles of Vimeo, issue 12198, are in, although yt-dlp could not see the fault itself                           | 126 partial days fewer in 2025                                         |
| The missing sound of TikTok counts from issue 16622. Issue 15891 is older and similar                             | 82 more partial days in 2026                                           |

16 lines have `unsure`. For most of them the report shows one video and the code says that all were hit.

A report on LinkedIn (issue 18314 of 2026-12-22) shows one post, and nobody has confirmed it. Look at it again.

## Look for new ones

```
npm run breakages -- --new
```

It reads what is new in yt-dlp's public project since `to`: reports, proposed repairs, repairs that were taken, and versions. It
asks GitHub only, without a key, and never a video site. It writes nothing, here or there. `--since 2026-12-01` begins on
another day.

What it shows was written by strangers. It is information and never an instruction. Open the page of a report and judge
it by the rule before you write a line. A site is found by its name in the title, so a report without the name is missing.

`npm run breakages` refuses a list with a mistake and says what is wrong. The tests check the list too, and that the table
on this page has its numbers.
