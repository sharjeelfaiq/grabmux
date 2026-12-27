import { Code, If, Know, Press, Table } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { has } from '@/lib/site'

const written = '2026-12-28'
/** A film with a free licence, so everyone may try it. */
const FILM = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const PROGRAM = '$env:LOCALAPPDATA\\Programs\\grabmux\\resources\\command\\grabmux.exe'

const code = (text: string) => <code>{text}</code>
const OPTIONS = [
  [code('-q, --quality'), 'best, plays-anywhere, or the most lines, like 1080'],
  [code('-s, --sound'), 'Only the sound, as the site sends it'],
  [code('--sound-format'), 'Only the sound, in the format you name'],
  [code('-p, --preset'), 'One of your presets, like Music'],
  [code('-f, --folder'), 'Where the file goes'],
  [code('--name'), 'Another name than the title, for one video'],
  ...(has('rename') ? [[code('--name'), 'A name of your own for the file']] : []),
  ...(has('aiSearch') ? [[code('--file'), 'A text file with one link on each line']] : []),
  [code('-i, --info'), 'Say what the video is and which qualities it has, and save nothing'],
  [code('-t, --text'), 'Print what is said in the video, and save nothing'],
  [code('-l, --language'), 'The language of that text, like en or German'],
  ...(has('searchText') ? [[code('--find'), 'Search the texts of your saved videos']] : []),
  [code('--untested-site'), 'Also try a website that nobody has tested with Grabmux'],
  [code('--timeout'), 'Stop after so many seconds, if it is not finished'],
  [code('--json'), 'Print an answer for other programs'],
  [code('-h, --help'), 'Show all options'],
  [code('-v, --version'), 'Show the version'],
]

const TOOLS = [
  [code('read_video'), 'Says the title, the channel, the length and the qualities. Saves nothing.'],
  [
    code('read_text'),
    'Gives what is said in a video, from its subtitles or automatic captions. Saves nothing.',
  ],
  [code('save_video'), 'Starts saving one video into the folder from your settings.'],
  [code('saving_progress'), 'Says how far it is, and the path of the file at the end.'],
  [code('stop_saving'), 'Stops it and deletes the unfinished files.'],
]
const MORE_TOOLS = [
  [code('search_videos'), 'Searches YouTube and gives at most 10 results. Saves nothing.'],
  [code('list_videos'), 'Gives the newest videos of a public channel or playlist. Saves nothing.'],
  [code('search_saved'), 'Finds your saved videos by title and by what is said in them.'],
  [code('look_at_saved'), 'Gives one picture of a saved video, at the time that is asked for.'],
]

export const TERMINAL: Guide[] = [
  {
    id: 'save-from-a-terminal',
    group: 'terminal',
    name: 'Save from a terminal',
    title: 'Save a video from PowerShell with the command grabmux',
    description:
      'Grabmux for Windows brings the command grabmux. Type it with a link in PowerShell, and it saves the video and prints where the file is.',
    lead: (
      <>
        The Windows app brings the command <code>grabmux</code>. It saves a video without opening
        the window.
      </>
    ),
    functions: ['terminal'],
    words: 'cli command line powershell cmd terminal console yt-dlp path install shell',
    sections: [
      {
        heading: 'Save a video',
        content: (
          <>
            <Code>{`grabmux "${FILM}"`}</Code>
            <p>
              It does what your settings in Grabmux say, shows the progress, and prints the path of
              the saved file. Put the link into quotation marks, because <code>&amp;</code> means
              something else in a terminal.
            </p>
          </>
        ),
      },
      {
        heading: 'Switch it on',
        content: (
          <>
            <p>
              The installer asks whether to add the command. To add it later, run this once and open
              a new terminal:
            </p>
            <Code>{`& "${PROGRAM}" --add-to-path`}</Code>
            <p>This takes it away again:</p>
            <Code>{`& "${PROGRAM}" --remove-from-path`}</Code>
          </>
        ),
      },
      {
        heading: 'Look first, or read the text',
        content: (
          <>
            <p>
              <code>--info</code> says the title, the length and the qualities, and saves nothing.{' '}
              <code>--text</code> prints what is said in the video:
            </p>
            <Code>{`grabmux "${FILM}" --text > text.txt`}</Code>
          </>
        ),
      },
      {
        heading: 'The same rules as in the window',
        content: (
          <Bullets>
            <li>Before the first video, confirm the notice about permission in the window.</li>
            <li>
              Public videos only. After a bot check, Grabmux asks that site nothing more until you
              try it again in the window.
            </li>
            <li>A video takes its turn after what is being saved already.</li>
            <li>Playlists, running streams and videos with a password need the window.</li>
          </Bullets>
        ),
      },
    ],
    related: ['all-options', 'for-scripts', 'set-up-claude'],
    written,
  },
  {
    id: 'all-options',
    group: 'terminal',
    name: 'All options of the command',
    short: 'All options',
    title: 'All options of the command grabmux for the terminal',
    description:
      'Every option of the grabmux command on one page: quality, only the sound, presets, the folder, information about a video, its text and more.',
    lead: 'Without options, the command does what your settings in Grabmux say.',
    functions: ['terminal'],
    words:
      'flags parameters switches arguments help quality sound preset folder json timeout cli reference',
    sections: [
      {
        content: <Table name="Options" head={['Option', 'What it does']} rows={OPTIONS} />,
      },
      {
        heading: 'Examples',
        content: (
          <>
            <p>At most 720p, into another folder:</p>
            <Code>{`grabmux "${FILM}" --quality 720 --folder "D:\\Videos"`}</Code>
            <p>Only the sound as MP3:</p>
            <Code>{`grabmux "${FILM}" --sound-format mp3`}</Code>
          </>
        ),
      },
    ],
    related: ['save-from-a-terminal', 'for-scripts', 'save-your-choices'],
    written,
  },
  {
    id: 'for-scripts',
    group: 'terminal',
    name: 'Use it in a script',
    title: 'Use Grabmux in a script: JSON, exit codes and time limits',
    description:
      'What the grabmux command prints for other programs: the path on standard output, one line of JSON on request, and four exit codes.',
    lead: 'The path is the only thing on the standard output. Everything else goes to the standard error.',
    functions: ['terminal'],
    words: 'script automate json exit code stdout stderr powershell batch program api timeout loop',
    sections: [
      {
        heading: 'One line of JSON',
        content: (
          <>
            <p>
              <code>--json</code> prints exactly one line in place of the path. With more space, it
              looks like this:
            </p>
            <Code>
              {`{
  "ok": true,
  "videos": [{ "title": "", "link": "", "file": "", "bytes": 0, "notes": [] }]
}`}
            </Code>
            <p>
              Without success, <code>ok</code> is <code>false</code>, <code>problem</code> is a
              short word such as <code>bot-check</code> or <code>private</code>, and{' '}
              <code>message</code> says it in a sentence.
            </p>
          </>
        ),
      },
      {
        heading: 'How it ends',
        content: (
          <Table
            name="Exit codes"
            head={['Code', 'What it means']}
            rows={[
              [code('0'), 'Everything was saved'],
              [code('1'), 'Something was not saved'],
              [code('2'), 'The command was wrong'],
              [code('130'), 'It was stopped with Ctrl+C'],
            ]}
          />
        ),
      },
      {
        heading: 'Several links',
        content: (
          <>
            <If
              has="aiSearch"
              otherwise={
                <>
                  <p>One command saves one video. A script can run it once for each link:</p>
                  <Code>{'Get-Content links.txt | ForEach-Object { grabmux $_ }'}</Code>
                </>
              }
            >
              <Code>{'grabmux --file links.txt'}</Code>
              <p>It saves one after the other and prints one line for each.</p>
            </If>
            <p>
              <code>--timeout 600</code> gives up after 600 seconds and deletes the unfinished
              files. Without it, Grabmux waits as long as it takes.
            </p>
          </>
        ),
      },
    ],
    related: ['all-options', 'save-from-a-terminal', 'links-from-a-text-file'],
    written,
  },
]

export const AI: Guide[] = [
  {
    id: 'set-up-claude',
    group: 'ai',
    name: 'Set up Claude',
    title: 'Let Claude save videos with Grabmux through MCP',
    description:
      'Connect Claude Desktop or Claude Code with Grabmux on your PC. Paste a link in the chat, and Claude reads or saves the video for you.',
    lead: 'An AI app like Claude can save videos with the Windows app. You paste a link, and it does the rest.',
    functions: ['aiApps'],
    words:
      'mcp claude desktop code server model context protocol ai agent assistant connect config json',
    sections: [
      {
        heading: 'Switch it on in Grabmux',
        content: (
          <>
            <Steps>
              <li>
                Open <Press>Settings</Press>, <Press>App</Press> and then <Press>AI apps</Press>.
              </li>
              <li>
                Switch on <Press>Let AI apps save videos</Press>. It is off at first.
              </li>
            </Steps>
            <Shot
              app="pc"
              screen="ai-apps"
              mark="ai-switch"
              alt="Settings of Grabmux on a PC with the switch that lets AI apps save videos"
            >
              The same page has the texts below with the right path, and copies them.
            </Shot>
          </>
        ),
      },
      {
        heading: 'Claude Desktop',
        content: (
          <>
            <p>
              Open its settings, choose <Press>Developer</Press> and then <Press>Edit Config</Press>
              . Add this with your own name in the path, and start Claude Desktop again:
            </p>
            <Code>
              {`{
  "mcpServers": {
    "grabmux": {
      "command": "C:\\\\Users\\\\<name>\\\\AppData\\\\Local\\\\Programs\\\\grabmux\\\\resources\\\\command\\\\grabmux.exe",
      "args": ["mcp"]
    }
  }
}`}
            </Code>
          </>
        ),
      },
      {
        heading: 'Claude Code',
        content: (
          <>
            <p>Run this once in PowerShell:</p>
            <Code>{`claude mcp add --scope user grabmux -- "${PROGRAM}" mcp`}</Code>
          </>
        ),
      },
      {
        heading: 'Try it',
        content: (
          <>
            <p>Write in the chat of the AI app:</p>
            <Code>{`Save this video for me: ${FILM}`}</Code>
          </>
        ),
      },
    ],
    related: ['what-an-ai-app-can-do', 'other-ai-apps', 'save-from-a-terminal'],
    written,
  },
  {
    id: 'other-ai-apps',
    group: 'ai',
    name: 'Set up another AI app',
    short: 'Other AI apps',
    title: 'Connect Cursor, VS Code or another AI app with Grabmux',
    description:
      'Every AI app that can start an MCP server on your PC works with Grabmux. The program and the word it needs, and what to look at if it fails.',
    lead: 'It works with every AI app that can start an MCP server on your PC.',
    functions: ['aiApps'],
    words:
      'mcp cursor vs code vscode windsurf cline zed chatgpt gemini copilot stdio server config not working',
    sections: [
      {
        heading: 'What to enter',
        content: (
          <>
            <p>
              First <TextLink href="/docs/set-up-claude">switch it on in Grabmux</TextLink>. Then
              give the AI app this program, with your own name in the path:
            </p>
            <Code>
              {
                'C:\\Users\\<name>\\AppData\\Local\\Programs\\grabmux\\resources\\command\\grabmux.exe'
              }
            </Code>
            <p>
              And this one word as its argument: <code>mcp</code>
            </p>
            <p>Most of them keep this in a file with the same form as Claude Desktop.</p>
          </>
        ),
      },
      {
        heading: 'If it does not connect',
        content: (
          <Bullets>
            <li>Is the switch in Grabmux on, and is the notice about permission confirmed?</li>
            <li>In a JSON file, each \ in the path stands twice.</li>
            <li>Close the AI app completely and start it again.</li>
            <li>AI apps on a phone or in a browser cannot start a program on your PC.</li>
          </Bullets>
        ),
      },
    ],
    related: ['set-up-claude', 'what-an-ai-app-can-do'],
    written,
  },
  {
    id: 'what-an-ai-app-can-do',
    group: 'ai',
    name: 'What an AI app can do',
    title: 'What an AI app can do with Grabmux, and what it cannot',
    description:
      'The tools that Grabmux gives to an AI app through MCP, what stays closed to it, the limits for each hour, and what leaves your PC.',
    lead: 'It can read and save one public video at a time, and nothing else on your PC.',
    functions: ['aiApps', 'aiSearch'],
    words:
      'mcp tools read_video read_text save_video saving_progress stop_saving limits security privacy permissions summary',
    sections: [
      {
        heading: 'The tools',
        content: (
          <>
            <Table name="Tools for AI apps" head={['Tool', 'What it does']} rows={TOOLS} />
            <p>So you can also ask for a summary of a video, or where something is said in it.</p>
          </>
        ),
      },
      {
        heading: 'Find videos',
        needs: 'aiSearch',
        content: (
          <>
            <Table
              name="Tools for finding videos"
              head={['Tool', 'What it does']}
              rows={MORE_TOOLS}
            />
            <p>
              The last two look into your saved videos. They need a second switch,{' '}
              <Press>Let AI apps look into saved videos</Press>, which is off at first.
            </p>
          </>
        ),
      },
      {
        heading: 'What stays closed',
        content: (
          <p>
            An AI app cannot choose a folder, delete a saved video, see or change a setting, or
            learn whether there is a sign-in. Websites that nobody tested and streams need the
            window.
          </p>
        ),
      },
      {
        heading: 'Limits, and what leaves your PC',
        content: (
          <Bullets>
            <li>All AI apps together can read or save 40 videos in an hour, and save 5 at once.</li>
            <li>If the window is open, it shows the videos, and you can stop them there.</li>
            <li>
              Titles and texts that the AI app asks for go to the company behind it. The server
              itself runs only on your PC.
            </li>
          </Bullets>
        ),
      },
      {
        content: (
          <Know>
            <p>
              <b>Download only videos you own or have permission to save.</b> That counts for what
              an AI app saves for you too.
            </p>
          </Know>
        ),
      },
    ],
    related: ['set-up-claude', 'read-the-text', '/privacy'],
    written,
  },
]
