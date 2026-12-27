# Grabmux for AI apps

An AI app like Claude can save videos with the Windows app (GM-269). It speaks MCP, the Model Context Protocol, with
a small server that runs on the user's PC only. The user asks "Save this video for me" and pastes a link, and the AI app
does the rest.

It is off at first. The switch is in Settings, under App, in the line "AI apps". That line also shows the texts below
with the right path, and copies them.

## Setting it up for Claude

1. Open Grabmux once, read the notice about permission, and switch on "Let AI apps save videos" in Settings.
2. **Claude Desktop:** open its settings, choose **Developer** and then **Edit Config**. Add this to the file, with your own
   name in the path, and start Claude Desktop again:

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

3. **Claude Code:** run this once in PowerShell instead:

   ```powershell
   claude mcp add --scope user grabmux -- "$env:LOCALAPPDATA\Programs\grabmux\resources\command\grabmux.exe" mcp
   ```

Other AI apps that can start an MCP server on the PC need the same program and the same word `mcp`. It works also without
the command in the terminal ([terminal.md](terminal.md)), because the whole path stands there.

## What it can do

| Tool              | What it does                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `read_video`      | Says the title, the channel, the length and the qualities. Saves nothing                                                                         |
| `read_text`       | Gives what is said in a video, from its subtitles or automatic captions. A language can be chosen, and a long text comes in parts. Saves nothing |
| `save_video`      | Starts saving into the folder from Settings. A highest resolution, only the sound or a preset that the user has named can be chosen              |
| `saving_progress` | Says how far it is, and the path of the file at the end                                                                                          |
| `stop_saving`     | Stops it and deletes the unfinished files                                                                                                        |

[in-step.md](in-step.md) compares this with the apps and the terminal. There is no tool for anything else. An AI app cannot choose a folder, delete a saved video, see or change a setting,
or learn whether there is a sign-in.

- Every rule of the window holds: public videos only, and after a bot check that site is asked nothing more until the user
  tries it again in the window. Websites that nobody tested, lists and streams need the window.
- The user can ask for a summary of a video, or where something is said in it. The AI app gets the text with its times. This is
  the only way in which the text of a video leaves Grabmux.
- All AI apps together may read or save 40 videos in an hour, and save 5 at once. More parts of the same text do not count. Closing Grabmux does not begin a new
  hour.
- If the window is open, it shows the videos, and the user can stop them there.
- The number of a video is known for a day, also after Grabmux was closed or has crashed. Then the AI app hears where the
  file is, or that the video was not finished. "Clear history" forgets this too.
- Every question gets an answer within 50 seconds, because AI apps give up after about a minute. If a site is slow, the
  answer says that Grabmux is still reading, and the next question gets the details without asking the site again.

## How it works

1. The AI app starts `grabmux.exe mcp` and keeps it running. Each question is one line on its input, and each answer one
   line on its output. Nothing listens on a port.
2. `grabmux.exe` starts Grabmux for the first question, in the same way as for the terminal, and passes the lines on. After five
   minutes without a question it lets Grabmux go, which then ends if it has no window and nothing left to save. The next question starts it again.
   If Grabmux ends before it has answered, or does not answer in time, `grabmux.exe` answers in its place.
3. `desktop/src/main/ai/serve-ai.ts` describes the tools and answers. `desktop/src/main/ai/ai-saves.ts` has the limits
   and remembers the videos, and hands the work to `desktop/src/main/outside/`, like the terminal.

It uses the official package `@modelcontextprotocol/server` (Apache-2.0), which speaks the versions of MCP before and since
2026-07-28. It brings `@opentelemetry/api` (Apache-2.0) along. That one only describes an interface: without
OpenTelemetry's other packages, which Grabmux does not have, it records and sends nothing.
