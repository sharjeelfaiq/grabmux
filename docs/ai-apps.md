# Grabmux for AI apps

An AI app like Claude can find and save videos with the Windows app (GM-269, GM-333). It speaks MCP, the Model Context Protocol,
with a small server that runs on the user's PC only. The user asks "Save this video for me" and pastes a link, or "Find the
newest videos about red kites", and the AI app does the rest.

It is off at first. The switch is in Settings, under App, in the line "AI apps". That line also has a second switch for the saved
videos, the setup file and the texts below with the right path, what AI apps did last, and a button that stops all of them.

## Setting it up

Open Grabmux once, read the notice about permission, and switch on "Let AI apps save videos" in Settings. Then:

- **Claude Desktop:** press "Show the file" and drag `Grabmux.mcpb` into the window of Claude Desktop, which asks whether to install it.
  Its settings can do it too: **Extensions**, **Advanced settings**, **Install Extension**. A double click does nothing with version
  20.3155 from the Microsoft Store, because Claude Desktop tells Windows nothing about such files.
- **Claude Code:** run this once in PowerShell:

  ```powershell
  claude mcp add --scope user grabmux -- "$env:LOCALAPPDATA\Programs\grabmux\resources\command\grabmux.exe" mcp
  ```

- **Cursor** and **VS Code:** Settings has a line for each. Copy it and run it once in PowerShell. The one for Cursor opens a
  `cursor://` address, and Cursor asks whether to install it. The one for VS Code uses `code --add-mcp`.
- **Claude Desktop without the file:** open its settings, choose **Developer** and then **Edit Config**. Add this to the file, with
  your own name in the path, and start Claude Desktop again:

  ```json
  {
    "mcpServers": {
      "grabmux": {
        "command": "C:\\Users\\<name>\\AppData\\Local\\Programs\\grabmux\\resources\\command\\grabmux.exe",
        "args": ["mcp"]
      }
    }
  }
  ```

Settings says whether an AI app has connected yet, and when the last one did.

Other AI apps that can start an MCP server on the PC need the same program and the same word `mcp`. It works also without
the command in the terminal ([terminal.md](terminal.md)), because the whole path stands there.

## What it can do

| Tool              | What it does                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read_video`      | Says the title, the channel, the length and the qualities. Saves nothing                                                                              |
| `read_text`       | Gives what is said in a video, from its subtitles or automatic captions. A language can be chosen, and a long text comes in parts. Saves nothing      |
| `save_video`      | Starts saving into the folder from Settings. A highest resolution, only the sound or a preset that the user has named can be chosen                   |
| `saving_progress` | Says how far it is, and the path of the file at the end                                                                                               |
| `stop_saving`     | Stops it and deletes the unfinished files                                                                                                             |
| `search_videos`   | Searches YouTube and gives up to 10 videos with title, channel, length and link. Saves nothing                                                        |
| `list_videos`     | Gives the first 30 videos of a public channel or playlist. Those of a channel are its newest. Saves nothing                                           |
| `search_saved`    | Finds saved videos by their title, by what is said in them and by the words below them, up to 20 places with a few sentences. Needs the second switch |
| `look_at_saved`   | Gives one picture of a saved video at a chosen time, at most 1,280 wide and high. Needs the second switch                                             |

[in-step.md](in-step.md) compares this with the apps and the terminal. There is no tool for anything else. An AI app cannot choose a folder, delete a saved video, see or change a setting,
or learn whether there is a sign-in.

- Every rule of the window holds: public videos only, and after a bot check that site is asked nothing more until the user
  tries it again in the window. Websites that nobody tested, streams and saving a whole list need the window.
- The user can ask for a summary of a video, or where something is said in it. The AI app gets the text with its times. Only this way
  and with `search_saved` does the text of a video leave Grabmux.
- All AI apps together may ask sites 40 times in an hour, for reading, saving, searching and listing, and save 5 videos at once.
  They may look at 60 pictures in an hour, for which no site is asked. More parts of the same text do not count. Closing Grabmux does not begin a new
  hour.
- Searching and listing are always done as a guest, also if there is a sign-in for YouTube. A playlist comes in its own order, because
  YouTube gives no other.
- Each place that `search_saved` finds says where it is: in the title, in what is said (then with the time) or in the words below the
  video (GM-580). Those come last. `read_video` and `read_text` never give the words below a video.
- `search_saved` needs a word that means something, never gives the whole list, and says how many places it left out. A picture comes
  from the saved file, so no site is asked. If only a part was saved, or the file is gone, the answer says so.
- If something is missing, the answer says what: AI apps are switched off, the second switch is off, the notice is not confirmed,
  Grabmux was not found, or it is too old for this.
- If the window is open, it shows the videos, and the user can stop them there.
- The number of a video is known for a day, also after Grabmux was closed or has crashed. Then the AI app hears where the
  file is, or that the video was not finished. "Clear history" forgets this too.
- Every question gets an answer within 50 seconds, because AI apps give up after about a minute. If a site is slow, the
  answer says that Grabmux is still reading, and the next question gets the details without asking the site again.

## Words for problems

Every answer says in one sentence why something did not work. Beside it stands a short word that never changes. For a video
that is or was being saved it is `problem` in the answer, and `null` if nothing is wrong. If a tool refuses, it is `grabmux.app/problem` in the
`_meta` of the answer.

The words for videos, links and folders are those of [the terminal](terminal.md#words-for-problems). Only here there are also:

| Word                | Meaning                                                            |
| ------------------- | ------------------------------------------------------------------ |
| `not-allowed`       | The user has not allowed AI apps                                   |
| `saved-not-allowed` | The second switch, for saved videos, is off                        |
| `too-often`         | The limit for an hour is reached                                   |
| `too-many`          | Five videos are being saved for AI apps already                    |
| `still-reading`     | The site is slow. The same question gets the answer a little later |
| `no-list`           | There is no such channel or playlist, or it cannot be read         |
| `no-preset`         | The user has no preset with this name                              |
| `no-part`           | The text has fewer parts                                           |
| `no-picture`        | There is no picture of the saved video at this time                |
| `unknown-id`        | The number of a video is not known any more                        |

`closed` means here that Grabmux was closed before the video was finished.

## How it works

1. The AI app starts `grabmux.exe mcp` and keeps it running. Each question is one line on its input, and each answer one
   line on its output. Nothing listens on a port.
2. `grabmux.exe` starts Grabmux for the first question, in the same way as for the terminal, and passes the lines on. After five
   minutes without a question it lets Grabmux go, which then ends if it has no window and nothing left to save. The next question starts it again.
   If Grabmux ends before it has answered, or does not answer in time, `grabmux.exe` answers in its place.
3. `desktop/src/main/ai/serve-ai.ts` and `find-tools.ts` describe the tools and answer. `ai-rules.ts` has the switches, the limits for
   an hour and the list of what was done. `ai-saves.ts` remembers the videos, and hands the work to `desktop/src/main/outside/`,
   like the terminal.
4. `npm run command` in `desktop/` makes `Grabmux.mcpb` beside `grabmux.exe`. It is a ZIP with a `manifest.json` and a copy of
   `grabmux.exe`, in the format of [MCPB](https://github.com/modelcontextprotocol/mcpb). That copy starts the Grabmux that is installed
   under `%LOCALAPPDATA%\Programs\grabmux`. Such a file cannot use the names of Windows for folders, so it needs the small program.
   A Grabmux in another folder needs the lines for "Other AI apps", which have the whole path.

It uses the official package `@modelcontextprotocol/server` (Apache-2.0), which speaks the versions of MCP before and since
2026-07-28. It brings `@opentelemetry/api` (Apache-2.0) along. That one only describes an interface: without
OpenTelemetry's other packages, which Grabmux does not have, it records and sends nothing.
