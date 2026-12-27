# Draft: who makes Grabmux

For GM-395, GM-396 and GM-401. One page, https://grabmux.app/about, answers three things: who makes Grabmux,
how its texts are checked, and where to ask. **It is not built yet.** Every fact about a person comes from the
owner, and a gap stays a gap until then.

## What the owner has to answer

1. Two or three sentences about yourself that everybody may read.
2. Why did you make Grabmux?
3. May the page name a country, or show a picture? If not, both are left out.
4. Is everything in the draft true, above all the part about the AI assistant?

Left out in any case: a mail address, a phone number, a home and other businesses (GM-289).

## The text

**Title:** Who makes Grabmux

> Grabmux is made by Sharjeel Faiq, a full stack developer. **[GAP: answer 1]**

**Why Grabmux exists**

> **[GAP: answer 2]**

**How it is made**

> Much of the code was written with an AI assistant (Claude). Sharjeel decides what goes in. Every change is
> tested automatically before it becomes part of Grabmux, and the source code and all changes are open on
> GitHub.
>
> We also test the published versions with a list of real videos and publish what comes out. See the test
> results

**How the texts of this website are checked**

> An AI assistant helps to write these texts too. The names of buttons, the messages, the sites and the
> version numbers are compared with the app by automatic tests. Statements about other companies link to their
> own pages where that is possible.
>
> If you find a mistake, tell us with the form below and name the page.

**Where to ask**

| What you have                                  | Where                                                                  |
| ---------------------------------------------- | ---------------------------------------------------------------------- |
| A problem or a wish, without an account        | The form at Tally, a company in Belgium                                |
| A problem or a wish, with an account at GitHub | The feedback form on GitHub. Everybody can read it                     |
| A question about privacy or copyright          | An issue on GitHub. Everybody can read it, so leave private things out |

## Where each statement comes from

| Statement                                     | Source                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| Name and "full stack developer"               | The owner's public profile on GitHub                                         |
| Written with an AI assistant, and who decides | [texts.md](texts.md), to be confirmed by the owner                           |
| Tested before it becomes part of Grabmux      | [protect-main.md](../protect-main.md)                                        |
| Real videos                                   | [reliability.md](../reliability.md)                                          |
| Texts compared with the app                   | `website/tests/content.test.tsx`, and [claims.md](../claims.md) for the rest |
| The form at Tally                             | [reports.md](../reports.md)                                                  |
| Questions about privacy and copyright         | `AGENTS.md`, "The website"                                                   |

## What changes on the website

- Done in GM-395: the name in the footer leads to `/about`, and the page leads to GitHub.
- The facts for search engines name the page as the one about the maker. They stay the same otherwise (GM-385).
- Privacy and terms stay as they are. No page with prices is needed, because the download page says what
  Grabmux costs (GM-404).
