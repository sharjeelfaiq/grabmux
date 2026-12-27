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

## The rules that a test checks

`website/tests/search.spec.ts` reads every finished page before each merge (GM-427). It checks the
length of titles and descriptions, the canonical address, what is shown when a page is shared, the
order of the headings, the descriptions of pictures, the links from other pages, and the facts for
search engines. What still breaks a rule stands in its list `KNOWN`, with the ticket that takes it out.
