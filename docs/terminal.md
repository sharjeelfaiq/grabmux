# Grabmux in a terminal

The Windows app brings the command `grabmux` (GM-268). It saves a video without opening the window:

```powershell
grabmux "https://www.youtube.com/watch?v=aqz-KE-bpKQ"
```

It does what the settings of Grabmux say, shows the title and the progress, and prints the path of the
saved file. Put the link into quotation marks, because `&` means something else in a terminal.
`grabmux --help` lists the options: a quality, only the sound, a preset, a folder and a name.

`--name` gives the video another name than its title (GM-334). It is for one video, so a link to a post with several is refused:

```powershell
grabmux "https://www.youtube.com/watch?v=aqz-KE-bpKQ" --name "Rabbit for the talk"
```

With `--info` it says the title, the channel, the length and the qualities, and saves nothing (GM-281).

With `--text` it prints what is said in the video, from its subtitles or automatic captions, and saves nothing (GM-284).
`--language de` or `--language German` chooses another language than the one that is spoken:

```powershell
grabmux "https://www.youtube.com/watch?v=aqz-KE-bpKQ" --text > text.txt
```

With `--file` it saves the links of a text file, one after the other (GM-333). The file has one link on each line, and lines that
begin with `#` say nothing. A link that does not work does not stop the others:

```powershell
grabmux --file links.txt --folder "D:\Talks"
```

The rules are those of the window: a file with sign-ins, a picture or a file of more than 1 MB is refused, and a link that stands
there twice is saved once. The other options hold for every video, except `--name`, `--info` and `--text`, which are for one.

With `--find` it lists the saved videos with these words in the title, in what is said or in the words below them, and changes
nothing (GM-331, GM-580). Each one has its file, the times and the sentence after `Below it:`, and it works without internet:

```powershell
grabmux --find "red kites"
```

## Switching it on

Settings, App, Terminal says whether it is on, and copies the first of the two lines below and an example (GM-336).

The installer asks whether to add the command, and does so only after a yes. An update and a silent
installation do not ask. To add it later, or to take it away, run one of these and open a new terminal:

```powershell
& "$env:LOCALAPPDATA\Programs\grabmux\resources\command\grabmux.exe" --add-to-path
& "$env:LOCALAPPDATA\Programs\grabmux\resources\command\grabmux.exe" --remove-from-path
```

This changes only the list of folders of this Windows user. Uninstalling Grabmux takes it away too.

## The same rules as in the window

- Before the first video, the notice about permission has to be confirmed in the window.
- Public videos only. After a bot check Grabmux says so, and asks that site nothing more until the user
  tries it again in the window.
- A website that nobody tested needs the option `--untested-site`, and must not be switched off in Settings.
- A video takes its turn after what is being saved already. If the window is open, it shows the video, and
  the user can stop it there. Videos that wait there without having been started keep waiting.
- Lists, streams that are running and videos with a password need the window. [in-step.md](in-step.md) says why.

## For other programs

- The path is the only thing on the standard output. Everything else goes to the standard error.
- `--json` prints one line in place of the path. It has plain letters only, so PowerShell and every other
  program read it correctly, whatever language Windows has:

  ```json
  {
    "ok": true,
    "videos": [{ "title": "", "link": "", "file": "", "bytes": 0, "notes": [] }]
  }
  ```

  With `--info`, each video has `title`, `channel`, `seconds`, `hasPicture`, `qualities` and `note` instead. With `--text`, it has
  `title`, `language`, `isAutomatic`, `languages` and `paragraphs`, and each of those has `seconds` and `text`.

  With `--find`, each video has `title`, `link`, `file`, `isAutomatic`, `places` and `more`, the number of places that are left out.
  Each place has `seconds` in the video, `secondsInFile` and `text`. `secondsInFile` is `null` if nobody knows how the file was cut.
  If nothing is found, `videos` is empty and `ok` is `true`.

  Without success `ok` is `false`, `problem` is a short word such as `bot-check`, `private` or `network`, and
  `message` says it in a sentence. `videos` has what was saved before that.

- With `--file`, `failed` has the links that were not saved, each with `link`, `problem` and `message`. If there is one, `ok` is
  `false`, `problem` is `some-failed` and the command ends with 1. If the folder, the drive or the connection is the reason, the
  command ends there with that `problem`, and `failed` has all the links that are left.
- There is always exactly one line with `--json`, also when Grabmux is missing, cannot start or is closed in the middle.
  Then `problem` is `not-there`, `too-old`, `no-answer`, `cannot-start` or `closed`.
- `--timeout 600` stops after 600 seconds, if the video is not finished, and deletes its unfinished files. Then `problem`
  is `too-long`. Without it Grabmux waits as long as it takes, also for the videos before this one.
- It ends with 0 when everything was saved, 1 when something was not, 2 when the command was wrong, and 130
  after Ctrl+C.

## Words for problems

`problem` is one of these words. They never change, because scripts rely on them. If a new case needs a word, it gets a new one.

| Where it comes from                                                                         | Words                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The video or its site, in [failure-texts.ts](../shared/src/facts/problems/failure-texts.ts) | `private`, `removed`, `unavailable`, `refused-site`, `home-address`, `not-public`, `withheld`, `members-only`, `purchase`, `preview`, `password`, `wrong-password`, `region`, `live`, `not-live`, `upcoming`, `drm`, `age-check`, `sign-in`, `story`, `story-ended`, `account-check`, `no-video`, `elsewhere`, `bot-check`, `no-files`, `rate-limit`, `network`, `stuck`, `server`, `proxy`, `proxy-kind`, `refused`, `extraction`, `disk-full`, `file-too-large`, `folder`, `merge`, `check`, `engine`, `unknown` |
| The link or the command                                                                     | `wrong-link`, `wrong-file`, `wrong-use`, `wrong-command`, `list`, `untested`, `no-text`, `no-language`, `notice`                                                                                                                                                                                                                                                                                                                                                                                                   |
| The save folder and the drive                                                               | `folder-missing`, `folder-not-writable`, `folder-of-app`, `not-enough-space`, `file-too-large`                                                                                                                                                                                                                                                                                                                                                                                                                     |
| The end                                                                                     | `some-failed`, `stopped`, `paused`, `too-long`                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Grabmux itself                                                                              | `not-there`, `too-old`, `no-answer`, `cannot-start`, `closed`                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

`notice` means that the user has to confirm something in the window first. `live` is also the word for a stream that is still
running, and `unknown` for an error in Grabmux.

## How it works

`Grabmux.exe` is a program with windows, and Windows gives such a program no terminal: nobody could wait
for it, read its answer or press Ctrl+C. So there is a second, very small program.

1. `desktop/command/grabmux.cs` becomes `grabmux.exe`. It opens a pipe that only this Windows user can use,
   starts `Grabmux.exe` with the name of the pipe, and passes on what was typed. It takes the `Grabmux.exe` that it was installed
   with, or the one in `%LOCALAPPDATA%\Programs\grabmux`, because the setup file for Claude has a copy of it.
2. If Grabmux is open, the new one hands this over to it and ends, as it does for a `grabmux://` address.
   Otherwise the new one does the work without a window, and ends afterwards. So there is always only one
   Grabmux that writes to the database and the save folder.
   If the settings are damaged, Grabmux asks nothing in a window that nobody may see. It tells the terminal and ends.
3. `desktop/src/main/terminal/` reads the options and writes the answers. `desktop/src/main/outside/` reads
   the video and puts it into the queue, with the same code as for the window.

`npm run command` builds `grabmux.exe` with the C# compiler of the .NET Framework, which is a part of
Windows. So it needs no other tools, and has about 30 KB. `npm run pack` and `npm run installer` do it too.
