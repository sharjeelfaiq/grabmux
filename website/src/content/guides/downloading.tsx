import { MAX_LINKS } from '@app/video-link'
import { If, Know, On, Only, Press, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { hasOn } from '@/lib/site'

const written = '2026-12-28'
const isNew = hasOn('windows', 'look') || hasOn('android', 'look')

export const DOWNLOADING: Guide[] = [
  {
    id: 'save-several-videos',
    group: 'downloading',
    name: 'Save several videos in a row',
    short: 'Several videos',
    title: 'Save several videos in a row with the queue of Grabmux',
    description:
      'Paste up to 100 links at once, and Grabmux saves the videos one after another. How to start the queue, change its order, and try a video again.',
    lead: `Paste up to ${MAX_LINKS} links at once, and the queue saves them one after another.`,
    functions: ['queue', 'twoAtOnce'],
    words:
      'queue list links batch many bulk 100 multiple order later start all pause retry parallel',
    sections: [
      {
        heading: 'Fill the queue',
        content: (
          <>
            <Steps>
              <li>Copy the links together, one on each line.</li>
              <li>
                Press <Press>Paste</Press>. Grabmux lists the links that it cannot use and says why.
              </li>
              <li>
                Open <To name="downloading" /> and press <To name="startAll" />.
              </li>
            </Steps>
            <p>
              For a single video, press <To name="later" /> instead of Download.
            </p>
            <Shot
              app="pc"
              screen="downloading"
              mark="start-all"
              alt="Grabmux on a PC while it downloads a video, with the waiting videos beside it and Start all above them"
            >
              The videos that wait stand under Next.
            </Shot>
          </>
        ),
      },
      {
        heading: 'Change what waits',
        content: (
          <p>
            {isNew
              ? 'The three dots beside a video move, change or remove it. Those beside Next change all of them.'
              : 'Change list moves or removes the videos that wait.'}{' '}
            If you removed one by mistake, <Press>Undo</Press> brings it back.
          </p>
        ),
      },
      {
        heading: 'Two at once',
        needs: 'twoAtOnce',
        content: (
          <p>
            Two videos are saved at the same time if they come from different sites, so a short clip
            does not wait for a long film. Videos of one site always wait for each other. The switch
            is in Settings, under Internet.
          </p>
        ),
      },
      {
        heading: 'When one fails',
        content: (
          <p>
            The next one follows. Where another attempt can help, the failed one has a{' '}
            <Press>Try again</Press> button.{' '}
            <TextLink href="/docs/messages">What a message means</TextLink>
          </p>
        ),
      },
    ],
    related: ['links-from-a-text-file', 'start-later', 'playlists-and-channels'],
    written,
  },
  {
    id: 'links-from-a-text-file',
    group: 'downloading',
    name: 'Add links from a text file',
    short: 'Links from a text file',
    title: 'Save videos from a text file with links',
    description:
      'Open a text file with one link on each line, and Grabmux adds up to 1,000 of them to its queue. It leaves out what you saved before.',
    lead: (
      <>
        A text file with one link on each line becomes a queue of up to 1,000 videos.
        <Only of="linkFile" />
      </>
    ),
    functions: ['linkFile'],
    words: 'txt text file import export list links drop batch file save the queue',
    sections: [
      {
        heading: 'Open the file',
        content: (
          <>
            <p>
              Open <To name="linkFile" /> and choose the file. Before anything is added, Grabmux
              says how many links are new, saved before or cannot be used.
            </p>
            <On system="Windows">You can also drop the file on the window.</On>
            <On system="Android">You can also share the file to Grabmux from another app.</On>
          </>
        ),
      },
      {
        heading: 'Which file',
        content: (
          <Bullets>
            <li>A plain text (.txt), not a document of a word processor.</li>
            <li>One link on each line. Lines that begin with # are skipped.</li>
            <li>Links of single videos. Paste the link of a playlist on its own.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Make such a file',
        content: (
          <p>
            In the same place, Grabmux can write the videos that wait, or those you saved, into a
            text file.
          </p>
        ),
      },
    ],
    related: ['save-several-videos', 'move-to-a-new-device', 'for-scripts'],
    written,
  },
  {
    id: 'start-later',
    group: 'downloading',
    name: 'Start the queue at a set time',
    short: 'Start later',
    title: 'Start the downloads at night, or at any time you choose',
    description:
      'Let the queue of Grabmux start at a time you choose within the next 24 hours, and pause at another one. What your PC or phone needs for it.',
    lead: (
      <>
        For the night, or for hours in which your internet costs less.
        <Only of="startLater" />
      </>
    ),
    functions: ['startLater'],
    words: 'schedule timer night time clock pause planned off peak sleep',
    sections: [
      {
        heading: 'Choose the time',
        content: (
          <Steps>
            <li>Put the videos into the queue.</li>
            <li>
              {isNew ? 'Open the three dots beside Next and press ' : 'Beside Start queue, press '}
              <Press>Start later</Press>.
            </li>
            <li>
              Choose a time within the next 24 hours, and another one for a pause if you want.
            </li>
            <li>
              Press <Press>Set time</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'What it needs',
        content: (
          <>
            <On system="Windows">
              Grabmux has to be running and the PC has to be on. A tick keeps the PC awake until
              then.
            </On>
            <On system="Android">
              You can close Grabmux until then. Android may ask once whether Grabmux may start by
              itself.
            </On>
            <p>It counts for one time. For the next night, set it again.</p>
          </>
        ),
      },
    ],
    related: ['save-several-videos', 'data-and-speed', 'follow-a-channel'],
    written,
  },
  {
    id: 'continue-a-download',
    group: 'downloading',
    name: 'Continue a download',
    title: 'Continue an interrupted download where it stopped',
    description:
      'After a lost connection, a restart or a crash, Grabmux goes on with a download from where it stopped. Where to find it, and how to free the space.',
    lead: 'After a lost connection, a restart or a crash, a download goes on from where it stopped.',
    functions: ['continue'],
    words:
      'resume interrupted unfinished cancel stopped crash power cut internet lost delete partial files',
    sections: [
      {
        heading: 'Go on or delete',
        content: (
          <>
            <p>
              {isNew ? (
                <>
                  Open <Press>Downloading</Press> and then <Press>Unfinished downloads</Press>.
                </>
              ) : (
                <>
                  Grabmux lists the video under <Press>Unfinished downloads</Press>.
                </>
              )}{' '}
              Choose <Press>Continue</Press> to go on, or <Press>Delete files</Press> to free the
              space.
            </p>
            <If has="look">
              <p>
                If Grabmux was stopped in the middle, it says so when you open it.{' '}
                <Press>Continue all</Press> then goes on with everything.
              </p>
            </If>
          </>
        ),
      },
      {
        heading: 'When the internet is gone',
        content: <p>Grabmux waits for the connection and goes on by itself when it is back.</p>,
      },
      {
        heading: 'When you cancel',
        content: (
          <p>
            Grabmux asks whether to keep the unfinished files. Keep them if you may go on later.
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>
              A part of a video that is read from the site cannot go on after a stop. It starts
              again.
            </p>
          </Know>
        ),
      },
    ],
    related: ['save-several-videos', 'keep-running', '/help/network'],
    written,
  },
  {
    id: 'keep-running',
    group: 'downloading',
    name: 'Let Grabmux work in the background',
    short: 'In the background',
    title: 'Let Grabmux go on without its window or with the screen off',
    description:
      'Close the window on a PC or turn off the screen of your phone, and the downloads go on. How to choose this, and what the sounds and messages say.',
    lead: 'Downloads go on while you do something else, on a PC beside the clock and on a phone with the screen off.',
    functions: ['background', 'sounds'],
    words:
      'background tray hidden minimise close window notification sound screen off battery beside clock exit quit',
    sections: [
      {
        heading: 'On a PC',
        content: (
          <>
            <p>
              Close the window, and Grabmux asks: <Press>Keep running</Press> or <Press>Exit</Press>
              . When it keeps running, its icon is beside the clock, maybe behind the small arrow
              there. A click brings the window back.
            </p>
            <p>
              Your answer can count for every next time. Change it in <Press>Settings</Press>,{' '}
              <Press>App</Press> and then <Press>Close button</Press>. Grabmux never starts with
              Windows by itself.
            </p>
          </>
        ),
      },
      {
        heading: 'On a phone',
        content: (
          <p>
            Use other apps or turn the screen off. A notification shows how far the download is, and
            you can cancel it there. Android 15 and newer allow about 6 hours of this a day.
          </p>
        ),
      },
      {
        heading: 'Messages and sounds',
        content: (
          <p>
            <To name="notifications" /> decides whether you hear about a finished video.{' '}
            <Press>Sounds</Press> is below it. Grabmux is quiet while Windows or your phone wants no
            disturbance.
          </p>
        ),
      },
    ],
    related: ['pc-and-phone', 'follow-a-channel', 'live-streams'],
    written,
  },
  {
    id: 'data-and-speed',
    group: 'downloading',
    name: 'Save data, or limit the speed',
    short: 'Data and speed',
    title: 'Download only on Wi-Fi, or with a speed limit',
    description:
      'Keep Grabmux off your mobile data or a metered connection, leave speed for calls and games, and know why some downloads are slow.',
    lead: 'Keep videos off your mobile data, and leave speed for calls and games.',
    functions: ['dataLimit', 'speed'],
    words: 'wifi mobile data metered hotspot limit slow fast speed bandwidth throttle pieces cost',
    sections: [
      {
        heading: 'Only without extra cost',
        content: (
          <>
            <On system="Android">
              Switch on <Press>Download only on Wi-Fi</Press> in Settings, under Internet.
            </On>
            <On system="Windows">
              The same place has{' '}
              <Press>
                {hasOn('windows', 'look')
                  ? 'Download only without a data limit'
                  : 'Only without a data limit'}
              </Press>
              , for connections that Windows calls metered.
            </On>
            <p>Downloads then wait. You can still allow a single video.</p>
          </>
        ),
      },
      {
        heading: 'Limit the speed',
        needs: 'speed',
        content: (
          <p>
            Open <To name="speed" /> and type the megabytes per second. While a video is downloaded,{' '}
            <Press>No limit for this one</Press> takes the limit away.
            <Only of="speed" />
          </p>
        ),
      },
      {
        heading: 'Make it faster',
        needs: 'speed',
        content: (
          <p>
            <To name="pieces" /> is on already. It helps with sites like Twitch that send a video in
            many small pieces. Most sites decide themselves how fast they send.
          </p>
        ),
      },
    ],
    related: ['start-later', 'use-a-proxy', 'quality-and-format'],
    written,
  },
  {
    id: 'use-a-proxy',
    group: 'downloading',
    name: 'Use a proxy',
    short: 'Proxy',
    title: 'Use Grabmux behind the proxy of an office or a school',
    description:
      'Some offices and schools let programs into the internet only through a proxy. How to enter it in Grabmux, and how to test the connection.',
    lead: (
      <>
        Some offices and schools let programs into the internet only through a proxy.
        <Only of="proxy" />
      </>
    ),
    functions: ['proxy'],
    words: 'proxy office school company network firewall socks5 http ipv4 ipv6 connection test',
    sections: [
      {
        heading: 'Enter it',
        content: (
          <>
            <p>
              Open <To name="proxy" />. Grabmux uses the proxy of your system at first. For another
              one, type its address and port. The person who looks after the network knows them.
            </p>
            <p>The address, name and password are kept encrypted.</p>
          </>
        ),
      },
      {
        heading: 'Test it',
        content: (
          <p>
            <Press>Test the connection</Press> says whether the proxy, its password or a site is the
            trouble. If sites open in other apps but not in Grabmux, try <Press>Only IPv4</Press>.
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>This is for networks that need a proxy. It does not help against a bot check.</p>
          </Know>
        ),
      },
    ],
    related: ['/help/proxy', '/help/network', 'data-and-speed'],
    written,
  },
]
