# The final check before a larger version

Made for GM-345. The tests of each app look at one function at a time. This page is the look at everything together, before
Windows 1.7.0 and Android 1.2.0 are published. [maintenance.md](maintenance.md#make-a-release) says when it is repeated.

**Looked at on 2026-12-30**, with the code of these two versions: Windows 11 (64-bit), and virtual phones with Android 10 and 16.
Nobody has tried this version on a real phone yet. That is the owner's part, and its result belongs here.

## Every function

The functions and their names are those of "What Grabmux can do" in Settings.

- **Windows** and **Phone** name the tests that use the function through the pages of the real app and passed on that day. For
  Windows they are in `desktop/tests/window/`, for the phone in `mobile/scripts/emulator/`. yt-dlp is replaced there, so no site is asked.
- **computer** means that the test draws the real pages of the phone app on a computer and not on a phone. They are in
  `mobile/tests/unit/`.
- **Terminal** and **AI apps** are as in [in-step.md](in-step.md), which explains the letters and why something is missing.
- **Guide** is the page of the website that explains the function. GM-266 means that it is looked at with the new website.

| Function                         | Windows                             | Phone                    | Terminal               | AI apps                        | Guide  |
| -------------------------------- | ----------------------------------- | ------------------------ | ---------------------- | ------------------------------ | ------ |
| Paste a link                     | app, download, full-run             | app                      | yes                    | yes                            | GM-266 |
| Share to Grabmux                 | not there                           | share                    | -                      | -                              | GM-266 |
| Open in Grabmux                  | open-link                           | app                      | is given the link      | is given the link              | GM-266 |
| Use copied links                 | copied-link                         | function                 | no (a)                 | no (b)                         | GM-266 |
| Search                           | search                              | computer: search         | no (a)                 | yes                            | GM-266 |
| Which sites work                 | about, sites                        | swipe-back               | no (a)                 | no (b)                         | GM-266 |
| Shortcuts                        | not there                           | shortcut                 | no (h)                 | no (h)                         | GM-266 |
| Updates and versions             | app-update, engine-update           | app                      | no (a)                 | no (b)                         | GM-266 |
| Keep downloads working by itself | renewal                             | computer: renewal        | from Settings          | from Settings                  | GM-266 |
| Theme                            | theme, contrast                     | app                      | no (e)                 | no (e)                         | GM-266 |
| Everything larger or smaller     | size-keys, sizes                    | not there                | no (e)                 | no (e)                         | GM-266 |
| Colors of the wallpaper          | not there                           | app                      | no (e)                 | no (e)                         | GM-266 |
| Quality                          | quality                             | app, function            | yes                    | a resolution or only the sound | GM-266 |
| Audio only                       | quality, music                      | function                 | yes                    | yes                            | GM-266 |
| Language of the sound            | sound-languages                     | option                   | from Settings          | from Settings                  | GM-266 |
| Largest file size                | size-limit                          | option                   | from Settings          | from Settings                  | GM-266 |
| Only a part                      | parts, clips                        | option                   | no (a)                 | no (b)                         | GM-266 |
| One file for each chapter        | split                               | option                   | no (a)                 | no (b)                         | GM-266 |
| Sponsor parts                    | sponsors                            | option                   | from Settings          | from Settings                  | GM-266 |
| Subtitles                        | subtitles                           | function                 | from Settings          | from Settings                  | GM-266 |
| Extra files                      | extras                              | option                   | from Settings          | from Settings                  | GM-266 |
| Inside the file                  | settings, full-run                  | option                   | from Settings          | from Settings                  | GM-266 |
| Presets                          | presets, terminal-choices           | option                   | yes                    | yes                            | GM-266 |
| Name                             | names                               | name                     | yes, before saving     | no (b)                         | GM-266 |
| Names and folders                | settings, playlists                 | list                     | from Settings          | from Settings                  | GM-266 |
| Save to                          | settings                            | function                 | yes                    | from Settings                  | GM-266 |
| Whole playlists                  | playlists, channels, tiktok-lists   | list                     | no (a)                 | the first 30 videos            | GM-266 |
| Follow a channel                 | kept-lists                          | file                     | no (a)                 | no (b)                         | GM-266 |
| Live streams                     | live, planned, streams              | computer: live, planned  | no (a)                 | no (b)                         | GM-266 |
| WhatsApp statuses                | not there                           | status                   | no (g)                 | no (g)                         | GM-266 |
| Try untested websites            | untested-sites                      | computer: untested-sites | yes                    | no (b)                         | GM-266 |
| Sign-ins                         | sign-in, held-back                  | file                     | from Settings          | from Settings                  | GM-266 |
| Several videos in a row          | queue, several-links, reorder       | function, reorder        | takes its turn         | takes its turn                 | GM-266 |
| Links from a text file           | link-file                           | file                     | yes                    | no (b)                         | GM-266 |
| Start the queue later            | schedule                            | function                 | no (a)                 | no (b)                         | GM-266 |
| Unfinished downloads             | resume, cut-off                     | function, connection     | the same command again | the same video again           | GM-266 |
| Save mobile data                 | metered                             | connection               | from Settings          | from Settings                  | GM-266 |
| Speed limit                      | speed-limit                         | connection               | from Settings          | from Settings                  | GM-266 |
| Proxy and connection             | proxy                               | computer: proxy          | from Settings          | from Settings                  | GM-266 |
| Notifications and sounds         | notifications                       | notice, app              | no (f)                 | no (f)                         | GM-266 |
| Progress in the status bar       | not there                           | notice                   | no (f)                 | no (f)                         | GM-266 |
| Keep running                     | hidden                              | not there                | ends by itself         | ends by itself                 | GM-266 |
| Downloads go on                  | not there                           | app                      | ends by itself         | ends by itself                 | GM-266 |
| Saved videos                     | history, history-search, long-list  | app, long-list           | shown in Saved         | shown in Saved                 | GM-266 |
| Watch                            | watch, whole-screen                 | watch                    | no (a)                 | single pictures                | GM-266 |
| Subtitles while watching         | watch-on                            | watch                    | no (a)                 | no (b)                         | GM-266 |
| Go on where you stopped          | watch-on                            | computer: watch-on       | no (a)                 | no (b)                         | GM-266 |
| Listen only                      | listen                              | listen                   | no (a)                 | no (b)                         | GM-266 |
| Favourites                       | favourites                          | watch                    | no (a)                 | no (b)                         | GM-266 |
| Collections                      | collections                         | watch                    | no (a)                 | no (b)                         | GM-266 |
| Read the text                    | video-text                          | watch                    | yes                    | yes                            | GM-266 |
| Search what is said              | text-search                         | computer: text-search    | yes                    | yes                            | GM-266 |
| Send between phone and PC        | send                                | send                     | no (a)                 | no (b)                         | GM-266 |
| Videos you saved before          | saved-marks                         | file                     | no (a)                 | no (b)                         | GM-266 |
| Move to another device           | backup                              | file                     | no (a)                 | no (b)                         | GM-266 |
| Several videos at once           | choosing, choice-bar                | choose                   | no (a)                 | no (b)                         | GM-266 |
| Terminal                         | command, terminal, terminal-choices | not there                | yes                    | -                              | GM-266 |
| AI apps                          | ai, ai-answers, ai-finds            | not there                | starts the server      | yes                            | GM-266 |
| Videos that were not saved       | history                             | function                 | yes, the reason        | yes, the reason                | GM-266 |
| Feedback                         | feedback                            | function                 | no (a)                 | no (b)                         | GM-266 |
| Send Grabmux to a friend         | friend                              | app                      | no (j)                 | no (j)                         | GM-266 |
| Help                             | about, guide                        | app                      | yes, `--help`          | no (b)                         | GM-266 |

## The terminal

Each option was typed once and did what `--help` and [terminal.md](terminal.md) say.

| Option                                                                      | Test                         |
| --------------------------------------------------------------------------- | ---------------------------- |
| A link alone, `--folder`, `--name`, `--sound`, `--json`                     | terminal                     |
| `--quality`, `--preset`, `--sound-format`, `--untested-site`                | terminal-choices             |
| `--info`, `--text`, `--language`, `--find`, `--file`, `--help`, `--version` | terminal                     |
| `--timeout`, Ctrl+C, and the real `grabmux.exe`                             | command                      |
| `--add-to-path`, `--remove-from-path`                                       | installer, which GitHub runs |

## AI apps

Each of the nine tools was called once as [ai-apps.md](ai-apps.md) says.

| Tool                                                            | Test                    |
| --------------------------------------------------------------- | ----------------------- |
| `read_video`, `save_video`, `saving_progress`                   | ai, ai-answers, command |
| `read_text`, `stop_saving`                                      | ai                      |
| `search_videos`, `list_videos`, `search_saved`, `look_at_saved` | ai-finds                |

## Not tried

- **A real phone** and real videos of the sites with these versions. The tests use made-up videos.
- **A real sign-in.** The tests use a made-up one.
- **Sponsor parts on a phone, through the pages.** The test there stops at the question about SponsorBlock. That the parts are
  left out is tested inside the app without its pages (`mobile/tests/device/parts.ts`).
- **The lines with "computer"** on a virtual phone.
- **The guides.** Somebody follows each one step by step once the new website has them (GM-266, GM-337).
