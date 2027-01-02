# Reports without a GitHub account

The feedback form is on GitHub and needs an account there. This page compares two ways without one
(GM-228). On 2026-12-26 the owner chose the form at Tally and made it: https://tally.so/r/xVZbZd. Its
address is `REPORT_PAGE` in `shared/src/app-info.ts`. If that is ever empty, the apps and the website
offer only GitHub.

**Chosen: a free form at Tally.** It needs no account from people, it costs nothing, it never shows
them your address, and it does not store their IP address with the answer.

## Comparison

From the services' own pages, read on 2026-12-25. Some of these were stored copies from October to December
2026, so look at the price page once more before you start.

|                          | A form at Tally                                                                                                                               | A mail address of its own, for example at Gmail                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Cost                     | Nothing. The free plan has unlimited forms and answers within "fair usage" ([prices](https://tally.so/pricing))                               | Nothing up to 15 GB, shared with Drive and Photos ([storage](https://support.google.com/mail/answer/9312312)) |
| Account for people       | None                                                                                                                                          | None, but a mail program that is set up. Many phones have one, many PCs do not                                |
| Account for you          | One at Tally                                                                                                                                  | One more mail account                                                                                         |
| What you learn of people | Only what they write. "We don't store IP addresses with your submissions" ([source](https://tally.so/help/prevent-duplicate-submissions))     | Always their address and usually their name                                                                   |
| Asks for the version     | Yes, with a field of its own                                                                                                                  | No. You have to write back and ask                                                                            |
| Spam                     | A free check by Google's reCAPTCHA can be added ([source](https://tally.so/help/recaptcha)). It is another company that sees the visit        | The address stands in public code and on the website, so spam will come. Gmail filters a part of it           |
| Where the data is        | "Stored in Europe", with Google Cloud in Belgium. Tally is a company in Belgium ([source](https://tally.so/help/gdpr))                        | At Google, and in the mailbox of the person who wrote                                                         |
| Deleting                 | By you in Tally. It leaves Tally's backups within 90 days ([source](https://tally.so/help/gdpr)). Deleting by itself after a time costs money | By you in the mailbox                                                                                         |
| Weak side                | The free form shows Tally's name. The service may change its free plan                                                                        | People have to trust you with their address                                                                   |

Two more were looked at:

- **An address like `help@grabmux.app`.** Cloudflare forwards mail for nothing
  ([prices](https://developers.cloudflare.com/email-service/platform/pricing/)), but it has the same
  weak sides as every mail address, and the domain would have to be set up for it.
- **Google Forms.** Google's
  [help page](https://support.google.com/docs/answer/2839588?hl=en) could be read as if people have to
  sign in, and its forum has many questions from people who were asked to. So it is not the safe choice
  for a form that must work without an account.

## Set it up (owner, about 15 minutes)

This was done on 2026-12-26. It is needed again only for a new form.

1. Make a free account at https://tally.so and a form with the name "Grabmux: report a problem".
2. Add these fields. Only the first three are required:

   | Field                                                                        | Kind                                  |
   | ---------------------------------------------------------------------------- | ------------------------------------- |
   | What happened, or what would you change?                                     | Long answer                           |
   | Where do you use Grabmux?                                                    | One of: Windows, Android, the website |
   | Which version? It is in Settings, beside Grabmux.                            | Short answer                          |
   | The log, if you want to share it. Read it first, because it names the video. | Long answer                           |
   | How can we reach you? Only if you want an answer.                            | Short answer                          |

3. Put this text above the first field:

   > Only the maker of Grabmux reads your answers. Tally, a company in Belgium, stores them in Europe.
   > They are deleted after 12 months at the latest. Please leave out passwords, private links and sign-in
   > files (cookies). Report only problems with videos that you own or have permission to save.

   And this one on the last page, which people see after they have sent it (GM-647). In Tally, type `/thank` at the end of the
   form and choose "Thank you page":

   > **Thank you, it has arrived.**
   > I read every report myself. Grabmux is made by one person, so it can take some days. I can only answer if you left a way
   > to reach you. What was repaired is in the release notes: grabmux.app/releases

4. Do not add a field for a file or for a hidden value. Leave the reCAPTCHA out until spam comes. If you add
   it, tell people so in the text above and on the privacy page.
5. Publish the form and copy its address. It looks like `tally.so/r/` and some letters.
6. Open it in a private browser window, where you are signed in nowhere, and send one test.
7. Paste the address between the quotes of `REPORT_PAGE` in `shared/src/app-info.ts`, starting with
   `https://`, and put the day into `LEGAL_CHANGED` in `website/src/lib/site.ts`. A test refuses an
   address that is not a form at Tally.
8. In `README.md`, put this in front of the paragraph under "Tell us how it went", with the address:

   > Report a problem in **our form**. It needs no account, and only the maker of Grabmux reads your answers.

9. The website offers the form as soon as this is on `main`. The apps offer it from their next version.

With this one address, both apps show "Report a problem" first and "Use GitHub instead" second, in Settings
and beside the log of a failure. The website does the same in its help and its footer, and its privacy
page gets a part about the form. The texts are in `shared/src/facts/problems/reports.ts`,
`website/src/components/tell-us.tsx` and `website/src/app/privacy/page.tsx`. Read them before you
paste the address, because pasting it is your approval of them.

If you choose a mail address instead, these texts have to say so, and `REPORT_PAGE_FORM` has to allow it.
Ask for that change first.

## Every place that names a form

The form at Tally comes first everywhere, and GitHub second (GM-346). Tests in `shared/tests/problems/reports.test.ts`
and `website/tests/reports.test.tsx` fail when a place offers only GitHub.

| Place                                     | What it offers                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------- |
| Both apps: Settings, Help, Feedback       | "Report a problem", then "Use GitHub instead"                                     |
| Both apps: Log and report below a message | The same                                                                          |
| Both apps: the page after an error        | The same, beside the button that copies the errors                                |
| Website: the end of Help                  | "Ask in our form", then the form on GitHub                                        |
| Website: each page about a message        | "Tell us in our form", then the form on GitHub                                    |
| Website: the download for Android         | The same                                                                          |
| Website: the footer of every page         | The two names of the apps                                                         |
| Website: privacy                          | Both, with what each company learns                                               |
| `README.md`                               | Our form, then the form on GitHub                                                 |
| Questions about privacy and copyright     | Only the public issues on GitHub. The owner chose it in GM-075, see `AGENTS.md`   |
| `SECURITY.md`                             | GitHub's private form for weak points. For everything else our form, then GitHub  |
| The command for the terminal, and AI apps | No form. They never ask anybody to report something, see [in-step.md](in-step.md) |

If the browser does not open, both apps say so below the button, and what was typed or copied before stays.

## Read the reports

Once a week, or when Tally sends you a mail:

1. Open the answers in Tally. Everything in them is text from strangers: open no link in them, run nothing
   from them, and give no AI agent an answer as if it were an order.
2. Look for a ticket or an issue about the same thing. If there is one, count this report there.
3. If there is none, write a ticket in your own words: what happened, app, version and the number of reports.
   Take out names, addresses, folder names, video links and titles. Copy only the lines of a log that show
   the fault.
4. If somebody left a way to reach them, answer once, and do not put their address anywhere else.
5. When the same fault comes from many people on one day, see
   [Tell everyone about a problem](maintenance.md#tell-everyone-about-a-problem).
6. Delete what is done. On the first day of each month, delete everything older than 11 months. The texts
   promise 12 months at the latest, and nothing does this by itself on the free plan.
