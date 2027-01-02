# Security and privacy check

Checked on 2026-12-22 for GM-038, by reading the code, running the tests and watching
the packaged app. Repeat it when a program, a request or a web address is added.

## What is protected, and how

Every new function that opens a way into Grabmux adds its line here (GM-297). Before a version is published, this table is
gone through for everything that changed. `npm test` in `shared/` checks that the tests in it exist.

| Worth protecting                 | Who could attack, and by which way                              | What stops them                                                                                                    | Test                                                                                                                                                                                |
| -------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The computer or phone            | A video or website, with a title or link that acts as a command | Programs start without a shell, links stand after `--`, the options of yt-dlp are fixed                            | `desktop/tests/unit/source-safety.test.ts`, `desktop/tests/unit/downloads/run-program.test.ts`, `mobile/tests/unit/rules.test.ts`                                                   |
| The computer or phone            | Someone who changes a program on its way                        | Fixed addresses, HTTPS, size and checksum. The phone also checks the owner's signature                             | `desktop/tests/unit/engines/engine-install.test.ts`, `desktop/tests/unit/app/app-updates.test.ts`, `mobile/tests/unit/backend.test.ts`                                              |
| The computer or phone            | YouTube's player, a script of strangers that yt-dlp has to run  | It may only compute: Deno gets no permission, and the phone's QuickJS is built without files, programs and modules | `desktop/tests/engine/player-walls.test.ts`, `mobile/tests/device/programs.ts`                                                                                                      |
| The files of the user            | A title such as `../../x`, or a file from somebody else         | Names are cleaned, places outside the save folder are refused, nothing is replaced                                 | `desktop/tests/unit/files/file-name.test.ts`, `desktop/tests/unit/settings/backup.test.ts`, `desktop/tests/unit/saved/saved-file.test.ts`, `desktop/tests/unit/files/names.test.ts` |
| The files of the user            | A web page that wants to play or read other files               | The window plays only files of the history, by their number                                                        | `desktop/tests/unit/saved/saved-files.test.ts`                                                                                                                                      |
| The optional sign-ins            | Another site, another program, a log that is shared             | One encrypted session for each site, sent only there, never logged                                                 | `desktop/tests/unit/sign-in/session-store.test.ts`, `desktop/tests/unit/common/private-text.test.ts`                                                                                |
| Videos that are not for everyone | The user's own session, which may see more                      | What a site does not call public is refused                                                                        | `mobile/tests/unit/engines/say-public.test.ts`, `desktop/tests/unit/sign-in/site-sessions.test.ts`                                                                                  |
| Other devices at home            | A page of a website that nobody tested                          | Every connection is checked at the last moment and has to be public                                                | `desktop/tests/engine/untested-sites.test.ts`, `mobile/tests/unit/engines/only-public.test.ts`                                                                                      |
| The decisions of the user        | A website that opens a `grabmux://` address                     | It can only show one video. Saving always needs a press                                                            | `desktop/tests/window/open-link.spec.ts`, `shared/tests/sites/video-link.test.ts`                                                                                                   |
| The decisions of the user        | A title that gives orders to an AI app                          | Off at first, nine small tools, limits for each hour, titles marked as words of strangers                          | `desktop/tests/unit/ai/ai-saves.test.ts`, `desktop/tests/window/ai.spec.ts`                                                                                                         |
| The decisions of the user        | A video whose words give orders to an AI app                    | The words are marked as those of strangers, come in small parts, and the tools stay the same few                   | `desktop/tests/unit/ai/ai-texts.test.ts`, `desktop/tests/window/ai.spec.ts`                                                                                                         |
| The decisions of the user        | A link in the words below a video                               | It is text, only web addresses open, and the system asks first with the whole address                              | `desktop/tests/unit/text/read-below.test.ts`, `desktop/tests/window/words-below.spec.ts`, `shared/tests/text/description.test.ts`                                                   |
| The terminal                     | A title with characters that command it                         | They are taken out before a title is shown                                                                         | `desktop/tests/unit/terminal/terminal.test.ts`, `desktop/tests/window/terminal.spec.ts`                                                                                             |
| The window                       | A page or text that wants more than it may                      | Sandbox, strict content policy, every message is checked, no raw HTML                                              | `desktop/tests/unit/window/security.test.ts`, `desktop/tests/unit/answer-request.test.ts`                                                                                           |
| The disk and the connection      | A channel that is followed and publishes far too much           | 30 videos and 20 GB a day, no sign-in, only the lists that the user added                                          | `desktop/tests/engine/followed.test.ts`, `desktop/tests/unit/lists/followed-lists.test.ts`                                                                                          |
| The files of the user            | Somebody in the same network, while sending is open             | Nothing listens otherwise. TLS 1.3, six digits on both devices, three tries, a yes for each transfer               | `desktop/tests/unit/send/door.test.ts`, `desktop/tests/unit/send/strangers.test.ts`, `desktop/tests/unit/send/sending.test.ts`                                                      |
| The files of the user            | A paired device that was taken over                             | It sees only what was chosen now. Names, sizes and checksums are checked, and nothing is replaced                  | `desktop/tests/unit/send/strangers.test.ts`, `desktop/tests/unit/send/certificate.test.ts`                                                                                          |
| The decisions of the user        | A website or a code that opens the phone app with a false PC    | It only asks. Without the same digits on both devices nothing is sent                                              | `desktop/tests/unit/send/false-pc.test.ts`, `mobile/tests/unit/send/send.test.tsx`, `website/tests/pages.spec.ts`                                                                   |
| What people read about faults    | Someone who took over the GitHub account                        | Short plain text without addresses, which starts nothing                                                           | `shared/tests/problems/outage.test.ts`, `desktop/tests/unit/problems/outage-notice.test.ts`                                                                                         |
| How people use Grabmux           | The service that gets the steps, or whoever takes it over       | Nothing without a yes. Only steps from one fixed list, no words of the user, no number for a person                | `desktop/tests/unit/usage/usage.test.ts`, `shared/tests/usage/steps.test.ts`, `mobile/tests/unit/usage/usage.test.tsx`                                                              |

What does not stop them: whoever takes over the GitHub account of Grabmux, yt-dlp or Deno can publish a bad version
with a right checksum. Another program that already runs as the same Windows user can do what that user can.

## Programs are started safely

- `desktop/src/main/platform/run-program.ts` starts yt-dlp, FFmpeg and FFprobe directly, with
  `shell: false`. It accepts only a full path to an `.exe` file, and links are placed
  after `--`, so a link can never be read as an option. Each program gets a folder of its own for
  temporary files, which is deleted when it ends or is stopped.
- `desktop/src/main/engines/install.ts` runs Windows' own `tar.exe` on a checked zip file.
- `desktop/src/main/app/powershell.ts` runs the PowerShell of Windows. It gets one of two fixed scripts, and
  nothing from links or videos:
  - `desktop/src/main/internet/metered.ts` asks whether the connection is metered, only while the user wants
    downloads to wait for one without a data limit (GM-215).
  - `desktop/src/main/app/quiet.ts` asks before a sound whether Do not disturb is on and whether a program
    is using the microphone, as in a call (GM-280). It does not learn or keep which program, and never
    listens. The answer is one word that stays in Grabmux.
- yt-dlp ignores its settings files, plugins and shared cache on the PC. It starts Deno
  itself, without access to files or the network. The QuickJS of the phone has no such switch. As its makers publish it, a
  script can read files and start programs, so `mobile/scripts/engine/build.sh` leaves these parts out (GM-297).
- The only plugin is Grabmux's own, from `shared/src/backend/engines/additions/keep-player.ts` (GM-227). While a
  video is read, it keeps YouTube's player script in a folder of Grabmux. It keeps no sign-in, cookie,
  link or video address, and refuses to keep anything for other sites, where it could be a token.
- Another file of that plugin helps with parts of a video (GM-191). FFmpeg then reads the piece from the address
  that yt-dlp found, with the same headers. The address and the headers are kept out of the logs.
- One more file says which part of its video a clip of YouTube is (GM-192).
- Another file of the plugin stops FFmpeg when it would leave out the proxy (GM-202). FFmpeg knows plain HTTP proxies only and
  goes to the site directly with any other, without a word.
- A last file lets yt-dlp open public addresses only, on sites that nobody tested. See
  [below](#pages-of-untested-websites).
- `desktop/tests/unit/source-safety.test.ts` fails if any other file starts programs.

## Links in the words below a video

- Strangers write these words, and somebody can put a harmful link there (GM-580). They are shown as text, letter by letter, never
  as HTML. A link opens nothing by itself, and nothing is loaded from it.
- After a press the backend looks at the address again (`safeAddress` in `shared/src/facts/text/description.ts`): only `http` and `https`,
  at most 2,000 letters, and no user name in it, which could hide the real website. Then Windows or Android asks, outside of the page,
  and shows the whole address as the browser will read it, so letters that look like others are seen. On Windows, Enter means Cancel.
- `desktop/tests/unit/text/read-below.test.ts` and `desktop/tests/window/words-below.spec.ts` check this.

## Messages from the window are checked

- Every request has a strict Zod schema in `shared/src/messages/`. A message with a wrong
  or extra field is refused before it reaches the backend.
- Only Grabmux's own page is answered, never a frame inside it.
- The page never sends a file path. It names a download or a log, and the backend
  opens it only if it made that file in this session.
- The page cannot name a web address either. It can ask for one of two browser extensions,
  and `shared/src/backend/sign-in/extensions.ts` has their addresses. They open in the user's own
  browser (GM-061). It can also ask for the feedback form, whose fixed address in
  `shared/src/app-info.ts` never gets a video link, a log or anything else added (GM-071). The same
  holds for the form without an account, once it has an address there (GM-228), and for the website
  and its help, which it asks for by the words `home` and `help` (GM-088).
- What yt-dlp and GitHub return is checked with Zod too.

## A notice is only ever text

- `notice.json` on `main` can tell users about a problem that everyone has (GM-229). Someone who took
  over the GitHub account could write into it, so nothing in it is trusted.
- `shared/src/facts/problems/outage.ts` accepts short sentences of plain English letters. A file with a web address,
  HTML, a line break, a sign that commands use, a long text or an end more than 60 days away is
  ignored as a whole.
- It is shown as plain text beside fixed sentences of Grabmux. Nothing in it can be pressed, opened or
  run, and it installs nothing. It can only name a version that Settings then finds by itself.
- The request is the same for everyone: a fixed address, without cookies, a version or a video. It is
  sent at the start and after a failed download, at most once in 5 minutes.
- Without an answer Grabmux works as before and says nothing.

## Addresses from other programs can only name a video

- The installer registers `grabmux://` for this Windows user (GM-072). Any website can open
  such an address, although browsers normally ask the user first.
- `shared/src/facts/sites/video-link.ts` accepts `grabmux://video/` with a valid video ID, and `grabmux://open/`
  with an encoded link that passes the check for pasted links (GM-151). So no address can lead to a
  file, the home network or a site that Grabmux does not support. Only the clean link that Grabmux
  makes from it is used, with nothing beside it but a start time (GM-192). Anything else only brings the window to the front.
- Grabmux then reads the video's details, as after a paste, also with an optional sign-in.
  A download, the queue and the settings always need a click in the window.
- Windows passes the address on after `--`, so nothing in it can act as an option of
  `Grabmux.exe`.

## The command for the terminal

Somebody can paste a link into a terminal without looking at it, and other programs can pass on links from
strangers (GM-268). [terminal.md](terminal.md) explains the command.

- `grabmux.exe` is a program and not a script, because Windows runs scripts through a shell, where a `&` in a link
  would start another command. It starts only the `Grabmux.exe` that was installed with it. What was typed is
  never on that command line. It goes through a pipe as text.
- The pipe is no port and cannot be reached from the network. `grabmux.exe` makes it for one command, with a name of
  128 random bits, and only this Windows user may open it. Grabmux itself waits for nobody: it connects only to the
  name that it was started with, and never for one behind `--`, where addresses from websites stand.
- The options are a fixed list in `desktop/src/main/terminal/typed.ts`. Anything else is refused, and nothing is
  passed on to yt-dlp. A link goes through the same check as a pasted one.
- The notices about permission and stories are shown in the window only. Without them nothing is saved.
- Titles, what is said in videos and the words below them come from strangers. Characters that command a terminal, or that turn the direction of a
  text, are taken out before anything is shown. `--find` only reads (GM-331).
- The installer adds the command to the user's own list of folders only after a yes. `grabmux.exe` does this itself,
  because an installer script would cut off a long list.
- A program that already runs as this Windows user can use the command too. It could do the same without Grabmux.

## AI apps

An AI app does what it reads, and a title on YouTube can be an order to it. So it gets very little (GM-269).
[ai-apps.md](ai-apps.md) explains the tools.

- It is off until the user allows it in Settings, and every single request looks at that setting. A copy of the settings for
  another device leaves it out, so a file from somebody else cannot switch it on.
- The server speaks only through the input and output of `grabmux.exe`, and through the same pipe as the terminal. It opens
  no port, so no website and no other device can reach it.
- There are nine tools: for reading what a video is, reading its text, saving, the progress and stopping, and since GM-333
  for searching YouTube, listing a channel, searching the saved videos and one picture of a saved video. Their input is checked with Zod, and an extra field, like
  a folder, is refused. None deletes a saved file, changes a setting, chooses a folder or says anything about sign-ins.
  An AI app can stop only what an AI app has started.
- Titles and channel names are cut to 200 characters, without characters that hide or turn text. Each answer says that strangers
  wrote them. The words below a video are not passed on with it, only sentences of them by
  `search_saved`, see below. This makes an order in a title less likely to work, but nobody can
  promise that an AI app ignores it. What it could reach here is another public video in the save folder, within the limits.
- The text of a video is passed on in parts of 12,000 characters, only when the AI app asks for it (GM-284). It has the same note
  and no hidden characters. A long text gives more room for an order, so the tools allow nothing more because of it.
- The words below a saved video (GM-580) can only be found with `search_saved`. Each place says that it is from them, is a few
  sentences long and has the same note and no hidden characters. No tool gives all of them.
- What the user has saved says much about a person. So the last two tools have a switch of their own, which is off at first,
  goes off with the first one, and is not in the copy for another device. The sentence beside it says that titles, sentences and
  pictures go to the AI app and its company. Without words that mean something nothing is found, so the whole list cannot be read
  in one go, and an answer has at most 20 places. Folders and names of files are never in it.
- A picture is one frame of the saved file, made on the PC with FFmpeg. No site is asked. The file comes from the history by the
  link of the video, so an AI app cannot name a file. A picture can have words in it that are an order, and the answer says so.
- All AI apps together may ask sites 40 times in an hour, save 5 videos at once and look at 60 pictures in an hour. Searching and
  listing count like reading. They are always done as a guest. Only the times of the last hour are kept.
- No answer tells whether there is a sign-in. Where the window would say that a sign-in is missing or old, an AI app hears only
  that the site asks for one.
- Settings shows the last 20 things that AI apps did, with the time, and stops all of them with one press. The press also takes
  the permission away. "Clear history" deletes this list.
- The setup file for Claude Desktop (`Grabmux.mcpb`) is made with each version and lies in the folder of the app. It has only the
  description and the same `grabmux.exe`, which looks for the installed Grabmux in the folder of the user's programs.
- A bot check stops the site as in the window. An AI app cannot try again, and cannot open a website that nobody tested.
- Grabmux sends nothing to the AI app that it did not ask for. What it asks for, like a title and the path of a file, goes to the
  company behind the AI app, as everything in that chat does.

## Lists that are followed

Grabmux reads and saves here while nobody is looking (GM-282), and whoever owns the channel decides what appears in it.

- It is off until the user switches it on for a list. It reads only these lists, once a day or once a week.
- An optional sign-in is never sent for it, neither for the list nor for a video (`queue/queued-download.ts`). So a video that is
  only for some people cannot be saved this way.
- `lists/follow-limits.ts` lets all lists together save 30 videos and 20 GB a day, also after a restart. A video without a
  known size counts as 1 GB. More than 10 new ones in a list at once are left to the user.
- A new title of a channel or video is only text. The folder is the one that the user has chosen, and nothing in a list can change
  it or a setting.
- After a bot check nothing is asked on that site until the user does it.
- `engine/followed.test.ts` and `lists/followed-lists.test.ts` check this.

## Sending between the phone and the PC

This is the only function that lets another device reach Grabmux (GM-283). The PC listens and the phone calls.

- **When:** the PC listens only while its window for sending is open. Closing it or ending Grabmux closes the port at once. After the
  end of the transfer nobody is answered any more, and the port closes within some seconds. Grabmux never opens anything in the router, and it
  answers only addresses of a home network.
- **Encryption:** TLS 1.3, and nothing older. Each device has a key of its own on the curve P-256 with a certificate that it signed
  itself. The PC keeps its key encrypted by Windows, the phone in Android's Keystore. No certificate authority is
  involved, so each device is known by the SHA-256 fingerprint of its certificate. The phone has the one of the PC from the code.
- **Pairing:** the phone binds itself to a random number before it learns the one of the PC. The six digits are made from both numbers and
  both fingerprints. A device in between would have to guess them, and gets three tries until the user opens sending again. Each
  side decides by itself whether it knows the other one, and stores it only after its own user said yes. It never believes the other side.
  A device can be removed in Settings.
- **Strangers:** without pairing, a device can only say its name and ask for pairing. It learns the name of the PC, which Windows also
  tells every device in the network. Its messages are at most 2,000 characters long and have to be there within five seconds. There are at
  most 24 connections, six from one address. While somebody fills these up, a paired phone may have to wait.
- **Paired devices** can ask only for the files that were chosen for this transfer, by their number and never by a path. What they offer is
  checked with Zod: names without folders, only endings of videos, sounds and pictures, sizes, and IDs of videos. An offer cannot be changed
  while the user reads it, and a yes counts only for the question that was on the screen. A file that is larger than announced is cut off,
  and one with another checksum is deleted.
- **Saving:** pieces go into the folder `.grabmux-received` first, which is in the save folder on Windows and in the app's own folder on
  Android. A finished file is moved from there without replacing another one. Only text and numbers of the entry are taken, never a place or a
  setting. The words below a video come with it (GM-580). They are cut at 10,000 letters, stay text, never replace words that are
  there, and are left out if the user keeps no texts. The small picture is kept as it came, at most 300 KB, and only ever shown as a picture. It never replaces one that is there.
- **The code:** its address stands behind `#`, which no browser sends to a website. The page `/connect` may not contact anybody.
  Whoever sees the code can ask for pairing in the same network, and nothing more. Any website can open such an address with a false PC. So
  the phone first asks whether to connect to a PC that it does not know, and until then that PC hears nothing of the phone. Such an address
  cannot end a transfer that is running.
- **What stays:** the name, the fingerprint and the last address of a paired device, in the database of Grabmux. Nothing of it is in a
  backup, a report or a log.
- **What is not stopped:** two people who say yes although the digits differ. Another program that runs as the same user can read the videos
  anyway.

## Pages of untested websites

Any page can be opened there (GM-172), also one that was made to do harm. It could send yt-dlp to a router, to another
device at home or to a program on this device.

- `shared/src/facts/sites/untested-link.ts` accepts only a name on the public internet, with `https`, without a port, a name
  or a password. The page has to say that the user saw the notice, and the backend looks at the setting again.
- `shared/src/backend/engines/additions/only-public.ts` is a file of Grabmux's own plugin that runs inside yt-dlp for these
  sites. It looks at every connection at the last moment, when the name has become a number, and stops those
  that are not public. So a forward, an address in the page and a public name with the number of a home device
  do not work either.
- With a proxy, the proxy finds the number. Then the names are checked, and a number at home is refused.
- Whatever would open connections in another way is switched off: FFmpeg, PhantomJS and requests in the form
  of another browser. yt-dlp ends before its first request if this file is missing.
- The small picture is fetched by Grabmux with `https` and without following a forward. A device at home has no
  valid certificate for a name on the internet, so it gets no request.
- There is no sign-in for these sites, and no cookie of another one is sent to them.
- `desktop/tests/engine/untested-sites.test.ts` and `mobile/tests/unit/engines/only-public.test.ts` try this with the real
  yt-dlp and pages that lead home. `npm test` checks the links.

## Only a video link is taken from the clipboard

- When Grabmux comes to the front, it can fill in a video link that was copied (GM-223).
  `takeCopiedLink` in `shared/src/backend/settings/user-settings.ts` reads the clipboard only after the user has
  confirmed the notice about permission, and not when this is switched off in Settings. It
  gives the page a video link or nothing. Other text is forgotten there, and never logged or saved.
- The details of the video are read, as after a paste. Nothing is downloaded without a press.
- On Android, `Copied.kt` first asks what kind of thing was copied. It does not read what
  is no text, what a password manager marked as private, or what Android itself found to hold
  no link. Each copy is read once, and only its time is kept. Android shows its own note each time.
- On Windows, the setting "Also tell me at once" is off at first. While it is on, Grabmux reads the text on
  the clipboard every second, as long as it is open. The last text stays in its memory, so
  that it can tell when there is another one.

## Saved videos that are played

The window may play videos and sound only from addresses that start with `saved://` (GM-267). Such an address has
two numbers, an entry of the history and one of its files, and never a path. `watch/saved-files.ts`
looks them up and answers only with a video or sound file of the history. The page still cannot read files or
connect to anything. No other program can open such an address, and playing needs no internet.
`desktop/tests/unit/saved/saved-files.test.ts` tries addresses for other files.

Subtitles for watching are read the same way, by the number of the entry (GM-341). Grabmux reads only those inside the video, and
files beside it that have its name, the ending of its own subtitles and are not newer than the video. They become plain text, with
limits for size and time (`shared/src/backend/text/saved-subtitles.ts`).

## Electron settings

- The settings from GM-003 still hold: context isolation, sandbox, no Node.js in the
  page, no navigation, no new windows, no permissions and a strict content policy.
  One question of the page is answered since GM-286: which loudspeakers there are, to pause when headphones
  are pulled out. A microphone, a camera and everything else stay refused.
  Tests cover them.
- `Grabmux.exe` cannot be used as plain Node.js, ignores `NODE_OPTIONS` and refuses
  changed app code (`electronFuses` in `desktop/electron-builder.yml`).
- Its debugging options still work, because the packaged app test needs them. Using
  them takes someone who can already start programs as this Windows user.

## Updates are verified

- yt-dlp and Deno come only from their own GitHub releases, over HTTPS. The address is
  built by Grabmux, and the size and SHA-256 checksum must match the release.
- yt-dlp's preview versions (GM-203) are used only if the user chooses them. They come only from
  yt-dlp's own `yt-dlp/yt-dlp-nightly-builds` on GitHub, with the same checks and the same test.
  They are made automatically every day, so fewer people have tried them.
- A new version is tested before it is used, and the previous one is kept. Every
  program is checked again when Grabmux starts.
- Nothing is installed without a press unless the user allows it once (GM-342). `engines/renewal.ts` then renews yt-dlp and,
  on Windows, Deno, with the same checks and the same test. A stable version has to be a day old, so that its makers can take
  back a faulty one. Only when a site cannot be read is it installed sooner. A version that failed the test or did not match
  its checksum is never tried again. Grabmux itself always asks.
- FFmpeg changes only with a new version of Grabmux.
- The checksum comes from GitHub as well, so it does not help if the yt-dlp or Deno
  account on GitHub is taken over.
- Grabmux finds its own new versions with electron-updater. It downloads and installs
  nothing until the user chooses to, and the SHA-512 checksum must match the release.
- An update is installed only with the signature of the owner (GM-296), whose key is not on GitHub. It covers the number
  and the file, and an older version is refused. [windows-updates.md](windows-updates.md) explains it. This begins with
  the version after the one that first knows the keys. Until then, the checksum has the same limit as above: it does not
  help if Grabmux's own GitHub account is taken over.
- The installer has no certificate that Windows knows (GM-054), so Windows warns at the first installation, and whoever
  downloads it by hand has only the checksum.

## Privacy

- Grabmux sends nothing about how you use it unless you say yes. There is no crash reporting and no
  Grabmux account or server. The last 10 errors of Grabmux itself are kept in a file on the device
  (`shared/src/backend/problems/crashes.ts`), without links, folders or anything in quotation marks. Only the user can copy them.
  How the last 100 downloads ended is counted in the settings, with nothing about the videos.
  [Below](#how-grabmux-is-used) stands what a yes allows.
- electron-updater makes a random number for each PC and normally sends it with every
  request. Grabmux sends the word `none` instead. A test checks this.
- Settings, the queue, the list of unfinished downloads, the history and logs stay in
  Grabmux's data folder. The user can clear the history, which deletes no video. The page can ask to
  delete the file of one entry (GM-216). It sends only the number of the entry, never a path, and the app deletes
  no folder and no file that is newer than the download.
- A copy for another device (GM-217) is written only after a press, to a place that the user chooses, and is sent nowhere. It has
  no sign-in, no log and no path of this device, only the place inside the save folder and the names of the collections. It is not encrypted, so
  whoever has the file can read the history, and the text beside the button says so.
- Such a file can come from anybody. It is at most 32 MB long, each value is checked, a place outside the save folder is refused,
  and Grabmux deletes no file of an entry that came with it.
- A text file with links (GM-204) can come from anybody too. It is at most 1 MB long, and each line passes the check for
  pasted links. The app gives the page the name and the text of the file, never its path. A saved one has only links and titles.
- After a bot check, Grabmux keeps the name of the site and the time, to warn before the next request
  (GM-242). It is deleted when the site answers again.
- For a recording or a video of 10 minutes or more, the history keeps where the user stopped (GM-286, GM-341). It goes with
  the entry and with Clear history, can be forgotten in the menu of a video, and is not in the copy for another device. What was played, and when, is written nowhere.
- What is said in a saved video is kept as text on the device, in `texts.db` (GM-331), and goes nowhere. It goes with the entry of the
  video, all of it can be deleted in Settings, and the copy for another device has it only if the user ticks that. The site of the
  video is asked for its subtitles once more, unless they are saved too. What was searched for is written nowhere.
- The words below a saved video are kept beside that (GM-580), with the same switch, the same button to delete them and the same tick
  for a copy. They came with the video, so no site is asked for them. For videos that were saved before, the site is asked only after a press.
- What a hint needs is counted on the device and sent nowhere (GM-338): how many links were pasted, whether they were single
  ones within ten minutes, the last choices if they were the user's own, whether a saved video was watched, and the days on which a hint was shown
  (`shared/src/backend/guide/guide-state.ts`). No link, title or time of watching is in it. The history keeps the name and address of the
  channel of a video, which go with the entry. The copy for another device names only the hints that are answered.
- "What this means" and "How it works" open addresses that are fixed in the code. Nothing about the user, a video or a link
  is added to them.
- "Send Grabmux to a friend" (GM-343) only copies a fixed sentence or hands it to the Share menu of Android. The address in it and in
  the code has no mark, so nobody learns who has passed it on. Grabmux sends nothing itself.
- The page Apps (GM-575) copies one fixed address, draws it as a code on the PC, or hands it to the Share menu of Android. It loads
  nothing, and its guides are fixed addresses too.
- For a video that the user takes out of the history, Grabmux keeps its ID, quality, file and time, to
  mark it when it is seen again (GM-160). It keeps neither its title nor its picture. "Forget these
  videos" in Settings deletes them.
- The words of a search go to YouTube and to nobody else, and only after a press (GM-164). Grabmux keeps
  them in memory while the results are shown. They are in no list, no setting and no log.
- For a playlist or channel that the user keeps (GM-161), Grabmux stores its address and name, the
  chosen quality and folder, the IDs of its known videos, and the title and the address of the picture
  of new ones. "Remove list" deletes all of it.
- Before a new version changes the database, Grabmux makes a copy of it in the same folder. The copy
  is deleted after 30 days. If the user clears the history or removes a video from it, the copy goes at
  the next start.
- When a video joins the queue or is saved, Grabmux fetches its small picture once and
  keeps it in the same database. It is deleted with the video's last entry in the queue
  and the history, or at the next start. Opening these lists contacts nobody.
- The rows of a list of TikTok, Vimeo, Dailymotion, Twitch, Kick, SoundCloud, Bandcamp or Mixcloud get their pictures the same way when they are shown (GM-162). They stay in
  memory, and are gone when Grabmux is closed.
- For a cover, Grabmux fetches the large picture from the same place when a download has ended (GM-179).
  Only JPEG, WebP and PNG are accepted, and FFmpeg is told which of them it gets, so a file that only
  pretends to be a picture cannot lead it to another address. It is not kept outside the saved file.
- Logs keep of every web address only the name of its site, whichever site it is (`shared/src/backend/common/private-text.ts`, GM-300).
  The rest can hold the user's internet address or a key. Only the plain link of a public video or list on a known site stays.
  Cookies, sign-in headers, keys, long random texts, internet addresses and the name of the home folder are hidden wherever they
  stand. The kept errors go through the same filter. Logs of versions without it are deleted once.
- The files with the description, the link and the details of a video (GM-188) are written by Grabmux from a short list of
  public facts. The link is the clean one. yt-dlp's own details file is never saved for the user, because it has stream
  addresses and headers in it.
- The optional YouTube sign-in is newer than this ticket's "no account or cookies".
  The owner approved it on 2026-12-22, and its rules are in `AGENTS.md`. It is stored
  encrypted, never logged, and can be deleted. Cookies of other sites in the chosen file
  are left out before anything is saved. While yt-dlp reads a video there is a
  readable copy in Grabmux's data folder, which is deleted straight after.
- The exported file is a key to the account, and it is outside of Grabmux. So after a sign-in was added, Grabmux offers to delete
  exactly that file (GM-300). It does so only after a press and past the Recycle Bin. The page never learns its path unless
  it could not be deleted.
- The same holds for the optional sign-ins of the other sites (GM-149). Each one is a
  file of its own, so yt-dlp never gets the cookies of two sites together. A guest asks first, and the
  sign-in is sent only when the site wants one, also because of an age limit. What the site then does not call public is refused.
- The password of a video (GM-168) goes from its field to yt-dlp for one reading. It is in no setting, database, file
  or log. While yt-dlp runs, other programs of the same user can see it in the list of running programs.
- The address, name and password of an own proxy (GM-202) are in one encrypted file, as a sign-in is. The page learns only
  that there is a password, never the password itself. If the address changes to another host, the saved password is forgotten,
  so that no other proxy gets it.
- yt-dlp gets the proxy in its environment, which other users of the PC cannot see, and not in its arguments. The logs
  replace the name and password in such an address with dots.
- A failed download stays in the history with the name of its log (GM-239). The log is deleted together
  with the entry, or when the video is saved after all.

## How Grabmux is used

Grabmux can tell which ways people take through it, but only after a yes (GM-587). The key in
`shared/src/facts/usage/key.ts` is empty now, so nobody is asked, no switch is there and nothing is sent.

- `shared/src/facts/usage/steps.ts` has every step that can ever be sent, with its allowed values. `shared/src/backend/usage/usage.ts`
  is the only place that sends. It refuses everything else, and there is no field for a free text.
- With each step go Windows or Android, the version of Grabmux, whether it is the first week, and a random number. The number is
  new at each start and after a day, and is written nowhere. So nobody can be followed from one start to the next.
- Never sent: links, IDs, titles, channels, pictures, search words, names of sites, files, folders and collections, sign-ins, texts,
  logs, error messages, the name of the device, and anything about WhatsApp statuses except that their page was opened.
- The steps go to PostHog in Frankfurt, in one request each, without cookies and without the language of the device. The request asks PostHog to make no profile, to work
  out no place, and to put `0.0.0.0` where the internet address would stand. PostHog still sees the address while it answers, as every server does. That it
  keeps none is a setting in the account of the owner, see [maintenance.md](maintenance.md#how-people-use-grabmux).
- The question comes once, after the third saved video. No answer counts as no. The answer, its day and the version of the question
  stay on the device, and the copy for another device does not have them.
- "Share how I use Grabmux" in Settings takes a yes back at once. What was not sent yet is thrown away, and a request on its way is stopped.
- "See exactly what is sent" shows the last steps since the start. They are kept only in memory, because the random number may be
  written nowhere.
- Nothing is sent while downloads wait for a connection without a data limit. The proxy of the user is used. When a step cannot be
  sent, it is thrown away, and nobody tries it again.
- Development and test copies send nothing, and neither do the terminal and AI apps.

These steps can be sent. A test compares the list with the code, and with the privacy page as soon as there is a key:

- Grabmux was opened
- A link was added: with Paste, with Share, from a copied link, from the search, from another program
- The choices for a video were shown
- Download was pressed: for a video, for only the sound
- A download ended: saved, stopped by you, failed because of the site, failed because of this device or its connection, failed because of Grabmux
- A saved video was used: watched, listened to, shared, made a favourite
- A function was opened: its name, like "Subtitles"

These functions have a name there: "Use copied links", "Search", "Which sites work", "Updates and versions", "Keep downloads working by itself", "Theme", "Colors of the wallpaper", "Quality", "Audio only", "Language of the sound", "Largest file size", "Only a part", "One file for each chapter", "Sponsor parts", "Subtitles", "Extra files", "Inside the file", "Presets", "Name", "Names and folders", "Save to", "Whole playlists", "Follow a channel", "Live streams", "WhatsApp statuses", "Try untested websites", "Sign-ins", "Several videos in a row", "Links from a text file", "Start the queue later", "Unfinished downloads", "Save mobile data", "Speed limit", "Proxy and connection", "Notifications and sounds", "Notification sound", "Progress in the status bar", "Keep running", "Oldest first", "Shuffle", "Subtitles while watching", "Collections", "Read the text", "Search what is said", "Send between phone and PC", "Videos you saved before", "Move to another device", "Several videos at once", "Terminal", "AI apps", "Apps", "Videos that were not saved", "Feedback", "Send Grabmux to a friend", "Help".

## Network contacts

Measured in the packaged app while it read and downloaded one public video at the best
quality, with a YouTube sign-in. `github.com` was added later, for GM-042, and the small
pictures that Grabmux itself fetches for GM-064:

| Address             | Contacted by        | Why                     |
| ------------------- | ------------------- | ----------------------- |
| `www.youtube.com`   | yt-dlp              | Details and subtitles   |
| `*.googlevideo.com` | yt-dlp              | YouTube's media servers |
| `i.ytimg.com`       | The window, Grabmux | The video's picture     |
| `api.github.com`    | Grabmux, at startup | Newest yt-dlp and Deno  |
| `github.com`        | Grabmux, at startup | Newest Grabmux          |

Since GM-194, Grabmux asks `sponsor.ajay.app` (SponsorBlock) about videos of YouTube, but only after the user turned on
"Sponsor parts" and read who is asked. It sends the first four characters of the SHA-256 of the video ID, without
cookies, and always asks for all kinds of parts. The answer is about every video with the same four characters, so the
service does not learn which one it is. It is checked with Zod, and only times and known kinds are used. This is read
from the code and tested in `desktop/tests/unit/parts/sponsors.test.ts`.

Since GM-342, Grabmux also asks `api.github.com` once a day while it is open, before it looks into followed lists and after a
video that it could not read, but only if the user allowed it to renew the engine by itself. GitHub is told nothing about the
video. Grabmux remembers on the device with which version of yt-dlp each known site worked last. This is read from the code
and tested in `desktop/tests/unit/engines/renewal.test.ts`.

Since GM-579, a newer yt-dlp also tries videos once more that failed because their site had changed. By itself it does so only
if the user allowed that renewal, and then never with a sign-in. Each video is asked for once with each version, at most 20 of
them, one after the other. A site that asks for proof or sets a limit is left alone. This is read from the code and tested in
`desktop/tests/unit/queue/after-repair.test.ts`.

Since GM-229, Grabmux also asks `raw.githubusercontent.com` for the notice, at startup and after a
failed download. This is read from the code and was not measured again.

- With a key and after a yes, Grabmux also sends steps to `eu.i.posthog.com`, see
  [above](#how-grabmux-is-used). No published version has a key. This is read from the code.
- Installing any update also uses the server that `github.com` sends files from.
- YouTube's picture server names `csp.withgoogle.com` as a place for error reports.
  Chromium notes the address. In the runs that were checked it sent nothing there.
- Windows proxy detection may look up the name `wpad` on the local network.
- With an own proxy or "Only IPv4", the app's own requests go through `desktop/src/main/internet/` and not through
  Chromium, which knows no password for SOCKS5. It checks certificates against the same lists: those of Node.js and those of
  Windows. A test refuses one that nobody signed.
- After a lost connection, Grabmux asks `github.com` for its `robots.txt` to see whether the internet is back, and
  `www.youtube.com` for an empty page only if GitHub does not answer. It sends no sign-in and nothing about the user or the video, and it stops
  when one of them answers (GM-287).
- "Test the connection" asks `www.youtube.com` and `github.com`, only after a press.
- yt-dlp chooses its own YouTube addresses, so a new version can use others.
  `desktop/tests/unit/source-safety.test.ts` checks only the addresses in Grabmux's own code.

The website contacts other servers only when a visitor allows it to count visits, and never before
(GM-291). [website.md](website.md#counting-visits) says which ones and what they are told. The apps have no
part in that.

## The Android app

Checked on 2026-12-25 for GM-126, by reading the code and with `mobile/tests/unit/rules.test.ts` and
the tests on the emulator. What is said above about requests, addresses, updates and privacy holds
here too, because the same code in `shared/` does it. This is different:

- **Programs:** `Programs.kt` is the only place that starts programs, never through a shell. It runs
  only files that Android itself unpacked from the installed app and that no app can change. yt-dlp is
  a script that this Python runs. The programs get an environment of their own, not the app's.
- **Permissions:** the internet, a notification, a service while a video is being saved and one while saved
  sound is played, and asking
  Android to install a new version. No access to photos, videos, contacts, the place or other files.
  `mobile/scripts/release/check-app.sh` stops a release that asks for anything else.
- **Files:** it writes to Downloads through Android's media store and to a chosen folder through
  Android's picker, so it never sees other files. Work files, logs and the database are in the app's own
  folders. Android's backup is off, so they do not leave the phone.
- **Playing saved videos** (GM-267): the player of Expo reads the file at its own address in Android's
  storage. It asks for no more permissions, and nothing about what was watched is kept.
- **Playing saved sound** (GM-286): the player reads the same files. Its notification and the lock screen show the title and the
  picture, as every music player does. Android lets other apps with access to notifications and Bluetooth devices see them too.
- **Notifications of downloads** (GM-476) show the title and the picture of a video. The lock screen hides them if the user wants
  that. Other apps cannot press their buttons: Try again and Watch open a page that no other app can open, and the others are
  given only to Android. Apps that the user lets read notifications see them like those of every app.
- **Other apps** can open Grabmux with a text, a `grabmux://` address or a page name. From a text it
  takes only a link, which then has to be a video of a supported site. A page name must be one of two. Nothing
  starts by itself. What is shared goes through `ShareEntry.kt`, the only new door for others (GM-332): it passes on at most 4,000
  letters and the address of a file, and nothing else that came along. The panel itself opens only from there. It shows the video
  and waits for a press. A shared text file (GM-204) is read only from the other app, so nobody can make Grabmux open a file of
  its own.
- **The optional sign-in** is encrypted with a key that never leaves Android's Keystore. The copy of
  the chosen file is deleted straight after reading. The file itself goes only when the user says so, and if Android does not allow
  that, Grabmux says where it is.
- **New versions** of Grabmux are found on GitHub and must match the published checksum. Android asks
  the user and refuses an app that was not signed with the owner's key
  ([android/signing.md](android/signing.md)).
- **A proxy** (GM-202): `Internet.kt` makes every request of the app, also those of React Native. The name and password are
  sent to the proxy only, never to a site.
- **Clear text:** the app refuses addresses without HTTPS. Only the build for the emulator allows them,
  for the video server of the tests.
- **Network contacts:** the same as below, with one difference. It asks `api.github.com` for new
  versions of yt-dlp and of Grabmux, and does not look for Deno. This is read from the code. It was
  not measured on a phone.

Found and fixed: on Android 10 to 12, another app could have sent the answer of Android's installer
and opened a window through Grabmux. That answer now needs a permission that only Grabmux has.

## What FFmpeg may read

FFmpeg opens files from strangers, so the one of the Android app is built with the parts that Grabmux uses and no others
(`mobile/scripts/engine/ffmpeg-options.sh`). On Windows it is a finished build with everything. There, and on the phone
too, each command names the formats that it may open (`shared/src/backend/engines/file-formats.ts`). A test compares the
two lists. Some parts can lead FFmpeg to other files or addresses, so each has a reason:

| Part                          | Why it is there                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `concat`                      | Joins pieces. Only for a list that Grabmux wrote itself                               |
| `hls`                         | Live streams and parts of videos, on sites that send them in small pieces             |
| `dash`, with libxml2          | Parts of videos on sites that describe the pieces in this way                         |
| `http`, `https`, `tls`, `tcp` | The pieces of these two. The addresses come from yt-dlp                               |
| `httpproxy`                   | The same through the proxy that the user has set                                      |
| `crypto`                      | Pieces of `hls` that the site sends encrypted, with the key that it gives to everyone |
| `file`, `pipe`                | The files of the download, and answers to Grabmux                                     |

A saved or downloaded file is always opened with `file` alone, so nothing in it can make FFmpeg use the internet.

## Known faults in the programs

Each week a workflow compares the programs with public lists of security faults (GM-299). What it found and does not touch
Grabmux stands with its reason in `.github/known-faults.json`. [maintenance.md](maintenance.md#when-a-program-has-a-known-fault)
says how fast to act on the others, and [SECURITY.md](../SECURITY.md) how people can report a problem.

The lists do not agree with each other. osv.dev has FFmpeg under three addresses with different faults under each, so the
check asks for all three, and does the same for yt-dlp, Deno, libxml2, curl_cffi and pycryptodomex (GM-526). For FFmpeg it
also reads the texts of the American list NVD, because many entries there name the version nowhere else. A fault that stands in
several places is named once. An address that no longer knows the program makes the check fail.

What the check cannot see:

- Faults that nobody has published, or whose text names neither the version nor "through" or "before" one.
- For Opus, libffi, cffi, mutagen, pycparser and curl-impersonate, everything but their makers' own notices on GitHub.
- The libraries inside the FFmpeg for Windows, such as dav1d, libvpx and OpenH264.
- Whether a file can reach the fault in Grabmux. Somebody has to read that, and the reason is written down.

## Dependency warnings

`npm audit --omit=dev` reports nothing for the Windows app. These warnings are left on purpose:

| Package                | Where                         | Why it stays                                                                                                                                                              |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `minimatch` 9          | Packing and testing the apps  | The packages that need it do not accept the repaired version. It only reads file patterns from this repository                                                            |
| `parse5` 7             | Tests of the Android app      | `jsdom` needs it. It reads only the pages of our own tests                                                                                                                |
| `css-what`, `domutils` | `react-native-svg` on Android | They belong to `react-native-svg/css`, which draws pictures from a text with CSS. Grabmux never imports it and draws only its own icons. The repaired versions do not fit |

`overrides` in `desktop/package.json` and `mobile/package.json` bring repaired versions of `tar`,
`node-gyp`, `semver`, `minimatch` and `glob` (GM-250). `tar` 8 needs `node-gyp` 13: with version 12,
building a native package would stop with "extract needs input or file". Remove an override once the
package that needs it asks for a repaired version itself.

## Found and fixed

- The spelling checker was on. Chromium can fetch its dictionaries from Google, so it
  is now off.
- yt-dlp shared a cache folder with other copies of yt-dlp on the PC. Grabmux no longer
  reads or writes it.
- `Grabmux.exe` could be run as plain Node.js. That is now blocked.
