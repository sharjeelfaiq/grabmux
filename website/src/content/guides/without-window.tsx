import { Code, Know, Press, Table } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { PROBLEMS, textOf } from '@/content/problems'

const written = '2026-12-27'
const added = '2026-12-30'
/** A film with a free licence, so everyone may try it. */
const FILM = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const PROGRAM = '$env:LOCALAPPDATA\\Programs\\grabmux\\resources\\command\\grabmux.exe'

const code = (text: string) => <code>{text}</code>
const OPTIONS = [
  [code('-q, --quality'), 'best, plays-anywhere, or the most lines, like 1080'],
  [code('-s, --sound'), 'Only the sound, as the site sends it'],
  [code('--sound-format'), 'Only the sound, as m4a, mp3, opus, aac, flac or wav'],
  [code('-p, --preset'), 'One of your presets, like Music'],
  [code('-f, --folder'), 'Where the file goes'],
  [code('-n, --name'), 'What the video is called, in place of its title'],
  [code('-i, --info'), 'Say what the video is and which qualities it has, and save nothing'],
  [code('-t, --text'), 'Print what is said in the video, from its subtitles, and save nothing'],
  [code('-l, --language'), 'The language of that text, like en or German'],
  [
    code('--find'),
    'List your saved videos with these words in the title or in what is said, and save nothing',
  ],
  [code('--file'), 'Save the links of a text file with one link on each line'],
  [code('--untested-site'), 'Also try a website that nobody has tested with Grabmux'],
  [code('--timeout'), 'Stop after so many seconds, if it is not finished'],
  [code('--json'), 'Print an answer for other programs'],
  [code('-h, --help'), 'Show all options'],
  [code('-v, --version'), 'Show the version'],
]

/** What is in each of the "videos" of the JSON. */
const FIELDS = [
  ['A video that was saved', 'title, link, file, bytes, notes'],
  [code('--info'), 'title, channel, seconds, hasPicture, qualities, note'],
  [code('--text'), 'title, language, isAutomatic, languages, paragraphs'],
  [code('--find'), 'title, link, file, isAutomatic, places, more'],
]

/** docs/terminal.md has the same words. Those about videos and sites come from the apps. */
const COMMAND_WORDS = [
  [code('wrong-link'), 'This is no link of a video that Grabmux can save'],
  [code('list'), 'The link opens a playlist or a channel'],
  [code('untested'), 'Nobody has tested this website, and it was not allowed'],
  [code('wrong-use'), 'The options are wrong or do not fit together'],
  [code('wrong-command'), 'The link has several videos, and --name is for only one'],
  [code('wrong-file'), 'The file is no list of links'],
  [code('no-text'), 'There is no text to read'],
  [code('no-language'), 'The video has no text in this language'],
  [code('notice'), 'You have to confirm a notice in the window first'],
  [code('folder-missing'), 'The folder was not found'],
  [code('folder-not-writable'), 'Windows does not let Grabmux save there'],
  [code('folder-of-app'), 'The folder belongs to Grabmux itself'],
  [code('not-enough-space'), 'The drive has too little space'],
  [code('some-failed'), 'Some links of the list were not saved'],
  [code('stopped'), 'It was stopped'],
  [code('paused'), 'The downloads were paused in Grabmux'],
  [code('too-long'), 'It took longer than --timeout allows'],
  [code('not-there'), 'Grabmux was not found on this PC'],
  [code('too-old'), 'This version of Grabmux is too old for it'],
  [code('no-answer'), 'Grabmux did not answer'],
  [code('cannot-start'), 'Grabmux cannot start'],
  [code('closed'), 'Grabmux was closed before it was finished'],
]
const AI_WORDS = [
  [code('not-allowed'), 'You have not allowed AI apps'],
  [code('saved-not-allowed'), 'The switch for saved videos is off'],
  [code('too-often'), 'The limit for an hour is reached'],
  [code('too-many'), 'Five videos are being saved for AI apps already'],
  [code('still-reading'), 'The site is slow. The same question gets the answer a little later'],
  [code('no-list'), 'This channel or playlist cannot be read'],
  [code('no-preset'), 'You have no preset with this name'],
  [code('no-part'), 'The text has fewer parts'],
  [code('no-picture'), 'There is no picture of the saved video at this time'],
  [code('unknown-id'), 'Grabmux does not know this download any more'],
]

const TOOLS = [
  [code('read_video'), 'Says the title, the channel, the length and the qualities. Saves nothing.'],
  [
    code('read_text'),
    'Gives what is said in a video, from its subtitles or automatic captions. Saves nothing.',
  ],
  [
    code('save_video'),
    'Starts saving into the folder from your settings. It can ask for a highest resolution, only the sound or one of your presets.',
  ],
  [code('saving_progress'), 'Says how far it is, and the path of the file at the end.'],
  [code('stop_saving'), 'Stops it and deletes the unfinished files.'],
  [code('search_videos'), 'Searches YouTube and gives at most 10 videos. Saves nothing.'],
  [
    code('list_videos'),
    'Gives the newest 30 videos of a public channel, or the first 30 of a playlist. Saves nothing.',
  ],
]
const SAVED_TOOLS = [
  [
    code('search_saved'),
    'Finds your saved videos by title and by what is said in them. Gives at most 20 places.',
  ],
  [code('look_at_saved'), 'Gives one picture of a saved video, at the time it asks for.'],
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
              The installer asks whether to add the command. To add it later, run this once in
              PowerShell and open a new window of it:
            </p>
            <Code>{`& "${PROGRAM}" --add-to-path`}</Code>
            <p>This takes it away again:</p>
            <Code>{`& "${PROGRAM}" --remove-from-path`}</Code>
            <p>
              <Press>Settings</Press>, <Press>App</Press> and then <Press>Terminal</Press> says
              whether it is on.
            </p>
          </>
        ),
      },
      {
        heading: 'Look, read or search',
        content: (
          <>
            <p>
              <code>--info</code> says the title, the length and the qualities. <code>--text</code>{' '}
              prints what is said in the video:
            </p>
            <Code>{`grabmux "${FILM}" --text > text.txt`}</Code>
            <p>
              <code>--find</code> searches your saved videos, also without internet. It prints the
              file, the time and the sentence:
            </p>
            <Code>{'grabmux --find "red kites"'}</Code>
          </>
        ),
      },
      {
        heading: 'The same rules as in the window',
        content: (
          <Bullets>
            <li>Before the first video, confirm the notice about permission in the window.</li>
            <li>The first story needs the window too, because it has a notice of its own.</li>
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
    related: ['all-options', 'save-a-list-of-links', 'for-scripts'],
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
        heading: 'What goes together',
        content: (
          <Bullets>
            <li>Use only one of the options for quality, sound and preset.</li>
            <li>
              <code>--language</code> belongs to <code>--text</code>.
            </li>
            <li>
              <code>--info</code>, <code>--text</code> and <code>--find</code> save nothing, so
              leave out what is about the file.
            </li>
            <li>
              <code>--name</code> is for one video, so not for a list or a post with several.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'Examples',
        content: (
          <>
            <p>At most 720p, into another folder:</p>
            <Code>{`grabmux "${FILM}" --quality 720 --folder "D:\\Videos"`}</Code>
            <p>Only the sound as MP3:</p>
            <Code>{`grabmux "${FILM}" --sound-format mp3`}</Code>
            <p>With a name of your own:</p>
            <Code>{`grabmux "${FILM}" --name "Rabbit for the talk"`}</Code>
          </>
        ),
      },
    ],
    related: ['save-from-a-terminal', 'save-a-list-of-links', 'save-your-choices'],
    written,
  },
  {
    id: 'save-a-list-of-links',
    group: 'terminal',
    name: 'Save a list of links',
    title: 'Save all links of a text file with one grabmux command',
    description:
      'Put the links of your videos into a text file, one on each line. One command in PowerShell saves them one after the other, with the same options.',
    lead: 'One command saves the links of a text file, one after the other.',
    functions: ['terminal', 'aiSearch'],
    words: 'batch many several bulk links txt file list urls queue --file powershell terminal',
    sections: [
      {
        heading: 'The command',
        content: (
          <>
            <Code>{'grabmux --file links.txt --folder "D:\\Talks"'}</Code>
            <p>
              The options for the quality, the sound, a preset and the folder count for every video
              in the list. A time limit counts for the whole list.
            </p>
          </>
        ),
      },
      {
        heading: 'The text file',
        content: (
          <>
            <Code>{`# Films\n${FILM}`}</Code>
            <Bullets>
              <li>One link on each line. Lines that begin with # are left out.</li>
              <li>A link that stands there twice is saved once.</li>
              <li>Playlists, channels, stories and untested websites do not work here.</li>
              <li>The file can have up to 1 MB.</li>
            </Bullets>
          </>
        ),
      },
      {
        heading: 'If a link does not work',
        content: (
          <p>
            Grabmux says why and goes on with the next one. If the folder, the drive or your
            connection is the reason, it stops, because the others would fail too.
          </p>
        ),
      },
    ],
    related: ['all-options', 'for-scripts', 'links-from-a-text-file'],
    written: added,
  },
  {
    id: 'for-scripts',
    group: 'terminal',
    name: 'Use it in a script',
    title: 'Use Grabmux in a script: JSON, exit codes and time limits',
    description:
      'What the grabmux command prints for other programs: the path on standard output, one line of JSON if you ask for it, and four exit codes.',
    lead: 'Only the answer, such as the path of the file, goes to the standard output. Everything else goes to the standard error.',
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
              Without success, <code>ok</code> is <code>false</code>, <code>problem</code> is{' '}
              <TextLink href="/docs/words-for-problems">a short word</TextLink> such as{' '}
              <code>bot-check</code>, and <code>message</code> says it in a sentence. The line comes
              also when Grabmux is missing or is closed in the middle.
            </p>
          </>
        ),
      },
      {
        heading: 'What each video has',
        content: (
          <>
            <Table name="Fields of a video" head={['With', 'Fields']} rows={FIELDS} />
            <p>
              Qualities have <code>resolution</code> and <code>bytes</code>. Paragraphs have{' '}
              <code>seconds</code> and <code>text</code>. Places have <code>secondsInFile</code>{' '}
              too. If <code>--find</code> finds nothing, <code>ok</code> is <code>true</code> and{' '}
              <code>videos</code> is empty.
            </p>
            <p>
              With <code>--file</code>, <code>failed</code> has the links that were not saved, each
              with <code>link</code>, <code>problem</code> and <code>message</code>.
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
              [code('0'), 'It worked'],
              [code('1'), 'It did not work, or something was not saved'],
              [code('2'), 'The command was wrong'],
              [code('130'), 'It was stopped with Ctrl+C'],
            ]}
          />
        ),
      },
      {
        heading: 'A time limit',
        content: (
          <p>
            <code>--timeout 600</code> gives up after 600 seconds and deletes the unfinished files.
            Without it, Grabmux waits as long as it takes, also for the videos before this one.
          </p>
        ),
      },
    ],
    related: ['words-for-problems', 'all-options', 'save-a-list-of-links'],
    written,
  },
  {
    id: 'words-for-problems',
    group: 'terminal',
    name: 'Words for problems',
    title: 'The words for problems that Grabmux gives to scripts',
    description:
      'Every short word that the grabmux command and the MCP server give to programs when something did not work, each with what it means.',
    lead: 'When something does not work, a program gets one of these words. They never change, so a script can rely on them.',
    functions: ['terminal', 'aiApps'],
    words:
      'error codes problem kind json script mcp api reference failed bot-check private network',
    sections: [
      {
        heading: 'Where the word is',
        content: (
          <Bullets>
            <li>
              With <code>--json</code>, it is <code>problem</code>.
            </li>
            <li>
              For a video that an AI app saves, it is <code>problem</code> too. If a tool refuses,
              it is <code>grabmux.app/problem</code> in <code>_meta</code>.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'The command and your PC',
        content: (
          <Table
            name="Words about the command and your PC"
            head={['Word', 'What it means']}
            rows={COMMAND_WORDS}
          />
        ),
      },
      {
        heading: 'The video or its site',
        content: (
          <>
            <Table
              name="Words about the video or its site"
              head={['Word', 'What it means']}
              rows={PROBLEMS.map((kind) => [
                code(kind),
                <TextLink key={kind} href={`/help/${kind}`}>
                  {textOf(kind).title}
                </TextLink>,
              ])}
            />
            <p>
              The sites here are examples. The word is the same for every site, and the message
              names the right one.
            </p>
          </>
        ),
      },
      {
        heading: 'Only for AI apps',
        content: (
          <Table name="Words only for AI apps" head={['Word', 'What it means']} rows={AI_WORDS} />
        ),
      },
    ],
    related: ['for-scripts', 'what-an-ai-app-can-do', '/docs/messages'],
    written: added,
  },
]

export const AI: Guide[] = [
  {
    id: 'set-up-claude',
    group: 'ai',
    name: 'Set up Claude',
    title: 'Let Claude save videos with Grabmux through MCP',
    description:
      'Connect Claude Desktop or Claude Code with Grabmux on your PC. Then ask in the chat, and Claude finds, reads or saves the video for you.',
    lead: 'An AI app like Claude can find and save videos with the Windows app. You ask in its chat, and it does the rest.',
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
              <li>If Grabmux is new, paste a link once and confirm the notice about permission.</li>
            </Steps>
            <Shot
              app="pc"
              screen="ai-apps"
              mark="ai-switch"
              alt="Settings of Grabmux on a PC with the switch that lets AI apps save videos"
            >
              The same page then shows what each AI app needs, with the right path.
            </Shot>
          </>
        ),
      },
      {
        heading: 'Claude Desktop',
        content: (
          <>
            <Steps>
              <li>
                On the same page, press <Press>Show the file</Press>.
              </li>
              <li>
                Drag the file <code>Grabmux.mcpb</code> into the window of Claude Desktop. A double
                click may do nothing.
              </li>
              <li>Claude Desktop asks whether to install it. Say yes.</li>
            </Steps>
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
            <p>
              Settings then says when an AI app connected last. Claude on a phone or in a browser
              cannot reach Grabmux.
            </p>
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
      'Connect Cursor or VS Code with one line, and other AI apps with a few lines for their settings file. Also what to look at if it does not connect.',
    lead: 'It works with every AI app that can start an MCP server on your PC.',
    functions: ['aiApps'],
    words:
      'mcp cursor vs code vscode windsurf cline zed chatgpt gemini copilot stdio server config not working',
    sections: [
      {
        heading: 'Cursor and VS Code',
        content: (
          <Steps>
            <li>
              First <TextLink href="/docs/set-up-claude">switch it on in Grabmux</TextLink>.
            </li>
            <li>
              On the same page, press <Press>Copy</Press> beside <Press>Cursor</Press> or{' '}
              <Press>VS Code</Press>.
            </li>
            <li>Run the line once in PowerShell. Cursor then asks whether to install it.</li>
          </Steps>
        ),
      },
      {
        heading: 'Any other AI app',
        content: (
          <>
            <p>
              Most of them keep their servers in a settings file. Add this with your own name in the
              path, and start the AI app again:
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
            <p>
              It works for Claude Desktop without the setup file too. There, open the settings,
              choose <Press>Developer</Press> and then <Press>Edit Config</Press>.
            </p>
          </>
        ),
      },
      {
        heading: 'If it does not connect',
        content: (
          <Bullets>
            <li>Is the switch in Grabmux on, and is the notice about permission confirmed?</li>
            <li>In a JSON file, each \ in the path stands twice.</li>
            <li>
              The setup file for Claude Desktop looks for Grabmux only where the installer puts it
              at first. In another folder, use the lines with the path.
            </li>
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
      'The nine tools that Grabmux for Windows gives to an AI app through MCP, what stays closed to it, and how much it can do in one hour.',
    lead: 'It can find, read and save public videos for you. If you allow it, it can also look into your saved videos.',
    functions: ['aiApps', 'aiSearch'],
    words:
      'mcp tools read_video read_text save_video saving_progress stop_saving search_videos list_videos search_saved look_at_saved limits security permissions summary',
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
        heading: 'Look into your saved videos',
        content: (
          <>
            <Table
              name="Tools for saved videos"
              head={['Tool', 'What it does']}
              rows={SAVED_TOOLS}
            />
            <p>
              They need a second switch, <Press>Let AI apps look into saved videos</Press>. It is
              below the first one, and off at first.
            </p>
          </>
        ),
      },
      {
        heading: 'What stays closed',
        content: (
          <Bullets>
            <li>
              An AI app cannot choose a folder or a file name, delete a saved video, or see or
              change a setting.
            </li>
            <li>It does not learn whether there is a sign-in.</li>
            <li>
              It saves one link at a time. Whole lists, running streams and untested websites need
              the window.
            </li>
            <li>After a bot check, it cannot ask that site again. Only you can, in the window.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Limits for all AI apps together',
        content: (
          <Bullets>
            <li>
              They can ask sites 40 times in an hour, for searching, listing, reading and saving.
            </li>
            <li>They can save 5 videos at once.</li>
            <li>They can look at 60 pictures of saved videos in an hour.</li>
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
    related: ['set-up-claude', 'what-ai-apps-did', 'words-for-problems'],
    written,
  },
  {
    id: 'what-ai-apps-did',
    group: 'ai',
    name: 'See and stop what AI apps do',
    short: 'What AI apps did',
    title: 'See what AI apps did with Grabmux, and stop all of them',
    description:
      'Grabmux shows the last 20 things that AI apps did with it, and one press stops all of them. Also what goes to the company behind the AI app.',
    lead: 'Grabmux shows what AI apps did last, and one press stops all of them.',
    functions: ['aiApps', 'aiSearch'],
    words: 'mcp privacy history activity log permission revoke switch off disconnect data company',
    sections: [
      {
        heading: 'See what they did',
        content: (
          <>
            <p>
              Open <Press>Settings</Press>, <Press>App</Press> and then <Press>AI apps</Press>.
              Below <Press>What AI apps did last</Press> are the last 20 things, each with its time.
            </p>
            <p>
              <Press>Clear history</Press> in <Press>Saved</Press> deletes this list too.
            </p>
          </>
        ),
      },
      {
        heading: 'Stop all of them',
        content: (
          <p>
            Press <Press>Stop all AI apps</Press>. Videos that they are saving are not finished
            then. It also switches off both permissions, until you give them again.
          </p>
        ),
      },
      {
        heading: 'What leaves your PC',
        content: (
          <>
            <p>
              Grabmux gives an AI app only what it asks for. This then goes to the company behind
              the AI app, like all else in that chat:
            </p>
            <Bullets>
              <li>The titles, details and texts of the videos that it finds or reads.</li>
              <li>The path of a file that it has saved.</li>
              <li>
                With the second switch: titles, sentences and single pictures of your saved videos.
              </li>
            </Bullets>
          </>
        ),
      },
    ],
    related: ['what-an-ai-app-can-do', 'set-up-claude', '/privacy'],
    written: added,
  },
]
