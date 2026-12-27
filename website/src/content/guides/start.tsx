import { Code, If, Know, On, Permission, Press, Table, To } from '@/components/guide-parts'
import { Shot } from '@/components/shot'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import type { Guide } from '@/content/guide'
import { hasOn, isPcAhead, newest, android } from '@/lib/site'

const written = '2026-12-27'
const hasNoWindow = hasOn('windows', 'terminal')

const COMPARED = [
  [
    'Where files go',
    'Your Downloads folder, or any other folder.',
    'The folder Grabmux in your Downloads, or another one.',
  ],
  [
    'Chosen at first',
    'The best quality.',
    '“Plays anywhere”, because many phones cannot play the best quality well.',
  ],
  [
    'How a link gets in',
    'Copy it and press Paste.',
    'The same, or Share in the app where you watch.',
  ],
  [
    'While you do other things',
    hasOn('windows', 'background')
      ? 'Close the window and let it keep running beside the clock. It keeps the PC awake until the download ends.'
      : 'Keep Grabmux open. It keeps the PC awake until the download ends.',
    'It goes on in other apps and with the screen off. Android 15 and newer allow about 6 hours of this a day.',
  ],
  ...(isPcAhead
    ? [
        [
          'Sites, lists and live streams',
          'All of them.',
          'For now YouTube, TikTok, Facebook and Instagram, one video at a time.',
        ],
      ]
    : []),
  ...(hasOn('android', 'statuses')
    ? [
        [
          'WhatsApp statuses',
          'Not on a PC, where WhatsApp keeps them locked.',
          'Saves photos and videos of statuses that you have already seen.',
        ],
      ]
    : []),
  ...(hasNoWindow
    ? [['Terminal and AI apps', 'Yes.', 'No. Phones have no terminal of this kind.']]
    : []),
]

export const START: Guide[] = [
  {
    id: '',
    group: 'start',
    name: 'Quick start',
    title: 'Grabmux docs: save your first video in five steps',
    description:
      'Install Grabmux on a PC with Windows 11 or on an Android phone, save your first public video in five steps, and find the file afterwards.',
    lead: 'From installing Grabmux to your first saved video.',
    functions: ['save'],
    words: 'start begin first video paste link download beginner how to',
    sections: [
      {
        heading: 'Install it',
        content: (
          <>
            <p>Grabmux is free and needs no account. Choose your device:</p>
            <Bullets>
              <li>
                <TextLink href="/docs/install-on-windows">Install on Windows</TextLink>, for PCs
                with 64-bit Windows 11
              </li>
              <li>
                <TextLink href="/docs/install-on-android">Install on Android</TextLink>, for phones
                and tablets with Android 10 or newer
              </li>
            </Bullets>
          </>
        ),
      },
      {
        heading: 'Save your first video',
        content: (
          <>
            <Steps>
              <li>Open Grabmux.</li>
              <li>Copy the address of a public video from your browser or from an app.</li>
              <li>
                Press <Press>Paste</Press>. Reading the details can take a few seconds or longer.
              </li>
              <li>
                Look at the title and the picture. The quality is chosen already, and you can pick
                another one.
              </li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <Shot
              app="pc"
              screen="first"
              mark="paste-pc"
              alt="The first screen of Grabmux on a PC with the field for a link and the yellow Paste button"
            >
              The Paste button on a PC. On a phone it is at the bottom right, where a thumb reaches
              it.
            </Shot>
            <Permission />
          </>
        ),
      },
      {
        heading: 'Find the file',
        content: (
          <p>
            On a PC, files go to your Downloads folder. On a phone, they go to the folder Grabmux in
            your Downloads. <TextLink href="/docs/find-your-files">Choose another folder</TextLink>
          </p>
        ),
      },
    ],
    related: ['quality-and-format', 'save-several-videos', 'pc-and-phone'],
    written,
  },
  {
    id: 'install-on-windows',
    group: 'start',
    name: 'Install on Windows',
    title: 'Install Grabmux on Windows 11, and what to do at the warning',
    description:
      'How to install Grabmux on a PC with 64-bit Windows 11: check the file, get past the blue warning, and update or remove the app later.',
    lead: 'For PCs with 64-bit Windows 11. Windows 10 has not been tested.',
    functions: ['save'],
    words:
      'setup exe installer smartscreen protected your pc unknown publisher hash checksum sha256 uninstall remove update smart app control',
    sections: [
      {
        heading: 'Download and install',
        content: (
          <>
            <Steps>
              <li>
                <TextLink href="/download">Download the installer</TextLink> and wait until your
                browser has finished.
              </li>
              <li>Check the file, as described below.</li>
              <li>
                Open the file. In the blue message, choose <Press>More info</Press> and then{' '}
                <Press>Run anyway</Press>.
              </li>
              <li>Open Grabmux from the Start menu.</li>
            </Steps>
            <p>
              It is installed for your Windows user only and needs no administrator. With it come
              the programs it uses: <TextLink href="/licences">yt-dlp, Deno and FFmpeg</TextLink>.
              No other software is added.
            </p>
          </>
        ),
      },
      {
        heading: 'Why Windows warns you',
        content: (
          <>
            <p>
              The installer is not signed, so Windows does not know who made it. That is why you see
              “Windows protected your PC”. Your browser may warn you as well.
            </p>
            <p>
              If Smart App Control is on, Windows may block the installer completely. Then Grabmux
              cannot be installed on that PC for now. Please do not turn off any protection for it.
            </p>
          </>
        ),
      },
      {
        heading: 'Check the file',
        content: (
          <>
            <p>
              This shows whether your file is the one that was published. Open PowerShell in the
              folder with the download and run:
            </p>
            <Code>{`Get-FileHash .\\${newest.name}`}</Code>
            <p>The result under “Hash” must be the same as this, in small or capital letters:</p>
            <Code isLong>{newest.sha256}</Code>
            <p>If it is different, delete the file and do not open it.</p>
          </>
        ),
      },
      {
        heading: 'Remove it',
        content: (
          <>
            <Steps>
              <li>
                Open the Windows settings, then <Press>Apps</Press> and{' '}
                <Press>Installed apps</Press>.
              </li>
              <li>
                Find Grabmux, open its menu and choose <Press>Uninstall</Press>.
              </li>
              <li>
                Choose whether the settings, the history, the logs and saved sign-ins are deleted
                too.
              </li>
            </Steps>
            <p>The videos you saved are kept either way.</p>
          </>
        ),
      },
    ],
    related: ['', 'keep-it-up-to-date', 'install-on-android'],
    written,
  },
  {
    id: 'install-on-android',
    group: 'start',
    name: 'Install on Android',
    title: 'Install Grabmux on an Android phone or tablet',
    description:
      'How to install Grabmux on a phone or tablet with Android 10 or newer, why Android asks first, and how to check the file or remove the app.',
    lead: 'For 64-bit phones and tablets with Android 10 or newer.',
    functions: ['save'],
    words: 'apk phone tablet play store play protect unknown apps sideload checksum remove',
    sections: [
      {
        heading: 'Download and install',
        content: (
          <>
            <Steps>
              <li>
                Open this page on your phone and{' '}
                <TextLink href="/download#android">download the app</TextLink>.
              </li>
              <li>
                Open the file. The first time, Android asks whether your browser may install apps.
                Allow it and go back.
              </li>
              <li>
                Choose <Press>Install</Press>.
              </li>
            </Steps>
            <p>
              Android or Google Play Protect may warn you, because the app does not come from the
              Play Store. You can take the permission away from your browser again afterwards.
            </p>
          </>
        ),
      },
      {
        heading: 'It is new',
        content: (
          <p>
            It was tested on virtual phones with test videos, but on only one real phone so far.
            Some things may not work on yours. <TellUs verb="Tell us" />
          </p>
        ),
      },
      {
        heading: 'Check the file',
        content: (
          <>
            <p>
              This is the SHA-256 checksum of the published file. A file manager or a checksum app
              can show the one of yours. If it is different, delete the file and do not open it.
            </p>
            <Code isLong>{android.sha256}</Code>
          </>
        ),
      },
      {
        heading: 'Remove it',
        content: (
          <p>
            Remove it like any other app. Its settings, history, logs and saved sign-ins are deleted
            with it. The videos you saved are kept.
          </p>
        ),
      },
    ],
    related: ['share-to-grabmux', 'keep-it-up-to-date', 'pc-and-phone'],
    written,
  },
  {
    id: 'share-to-grabmux',
    group: 'start',
    name: 'Save from the app where you watch',
    short: 'Share to Grabmux',
    title: 'Save a video with Share, or with a link you copied',
    description:
      'Two short ways into Grabmux: tap Share in the app where you watch a video on your phone, or copy its link and let Grabmux fill it in for you.',
    lead: 'On a phone, Share is the shortest way. On a PC and on a phone, a copied link is filled in by itself.',
    functions: ['share', 'copiedLink', 'shareSheet', 'iconMenu'],
    words:
      'share menu youtube app tiktok clipboard copied link shortcut icon hold panel open in grabmux',
    sections: [
      {
        heading: 'With Share, on a phone',
        content: (
          <>
            <Steps>
              <li>
                Tap <Press>Share</Press> in the app where you watch the video.
              </li>
              <li>Choose Grabmux. If it is not in the first row, look under More.</li>
              <li>
                Choose the quality and press <Press>Download</Press>.
              </li>
            </Steps>
            <If has="shareSheet">
              <p>
                Grabmux opens as a small panel at the bottom, so the app where you watch stays
                behind it. After Download the panel closes, and you go on watching.
              </p>
            </If>
          </>
        ),
      },
      {
        heading: 'With a copied link',
        content: (
          <>
            <p>
              Copy the link of a video and go to Grabmux. The link is already filled in, and nothing
              is saved before you press <Press>Download</Press>. Anything else that you copied is
              ignored and never kept.
            </p>
            <On system="Android">Android may tell you that Grabmux read what you copied.</On>
            <p>
              You can switch this off in Settings, under{' '}
              <If has="look" otherwise={<Press>Copied links</Press>}>
                <Press>App</Press> and then <Press>Use copied links</Press>
              </If>
              .
            </p>
          </>
        ),
      },
      {
        heading: 'From the icon',
        needs: 'iconMenu',
        content: (
          <p>
            Hold the icon of Grabmux on your phone. You then see <Press>Paste</Press>,{' '}
            <Press>Statuses</Press> and <Press>Downloading</Press>, and each one leads straight to
            its place.
          </p>
        ),
      },
      {
        heading: 'From this website',
        content: (
          <p>
            The field <TextLink href="/#open">Open in Grabmux</TextLink> on the start page hands a
            link to the installed app. It is sent to nobody else.
          </p>
        ),
      },
    ],
    related: ['', 'save-several-videos', '/sites'],
    written,
  },
  {
    id: 'pc-and-phone',
    group: 'start',
    name: 'What is different on a phone',
    short: 'PC and phone compared',
    title: 'Grabmux on a PC and on a phone: what is different',
    description:
      'Links, qualities, subtitles and the queue work the same way in Grabmux for Windows and for Android. This table shows what differs between them.',
    lead: 'Links, qualities, subtitles, the queue and the saved videos work the same way on both. This is what differs.',
    functions: ['save'],
    words:
      'difference compare windows android screen off background battery six hours iphone mac linux',
    sections: [
      {
        content: (
          <>
            <Table
              name="Windows and Android compared"
              head={['', 'Windows', 'Android']}
              rows={COMPARED}
            />
            <Know>
              <p>There is no version for iPhones, Macs or Linux.</p>
            </Know>
          </>
        ),
      },
      {
        heading: 'When Android ends a long download',
        content: (
          <p>
            Android 15 and newer allow{' '}
            <TextLink href="https://developer.android.com/develop/background-work/services/fgs/timeout">
              about 6 hours a day
            </TextLink>{' '}
            while Grabmux is not on the screen. After that, open Grabmux and choose{' '}
            <Press>Continue</Press>.
          </p>
        ),
      },
    ],
    related: ['install-on-windows', 'install-on-android', 'send-between-phone-and-pc'],
    written,
  },
  {
    id: 'app-or-website',
    group: 'start',
    name: 'How is Grabmux different from a website that saves videos?',
    short: 'An app or a website',
    title: 'An app or a website for saving videos: the difference',
    description:
      'A website needs no installation, and an app keeps the link and the file to itself. When each of them is the better choice for saving a video.',
    lead: 'A website needs no installation. Grabmux keeps the link and the file between you and the site of the video.',
    functions: ['save'],
    words:
      'online downloader website converter compare alternative safe virus ads mac iphone difference',
    sections: [
      {
        heading: 'When a website is easier',
        content: (
          <p>
            It works on a Mac or an iPhone too. For one video now and then, there is nothing to
            install.
          </p>
        ),
      },
      {
        heading: 'What Grabmux does differently',
        content: (
          <Bullets>
            <li>
              The video goes from its site straight to your device. We see neither the link nor the
              file, because Grabmux has no server.
            </li>
            <li>It checks the picture, the sound and the length of each file.</li>
            <li>It goes on where it stopped after a lost connection.</li>
            <li>It has no ads, and nobody pays for more.</li>
          </Bullets>
        ),
      },
    ],
    related: ['install-on-windows', '/privacy', 'videos-you-may-save'],
    written,
  },
  {
    id: 'keep-it-up-to-date',
    group: 'start',
    name: 'Keep Grabmux up to date',
    short: 'Updates',
    title: 'Update Grabmux and its download engine yt-dlp',
    description:
      'Video sites change often. How Grabmux tells you about new versions, why its download engine yt-dlp has updates of its own, and how to go back.',
    lead: 'Sites change often, so an old version can stop working. Grabmux looks for new ones when it starts and tells you.',
    functions: ['save', 'keepWorking'],
    words:
      'update upgrade new version yt-dlp deno engine preview nightly automatic old broken stopped working',
    sections: [
      {
        heading: 'Grabmux itself',
        content: (
          <p>
            It downloads and installs a new version only when you say so. On a phone, Android asks
            you once more. <TextLink href="/releases">What is new in each version</TextLink>
          </p>
        ),
      },
      {
        heading: 'The download engine',
        content: (
          <>
            <p>
              yt-dlp is the program inside Grabmux that reads the sites. It has its own updates,
              because it is repaired whenever a site changes. Open <To name="versions" /> and press{' '}
              <Press>Install update</Press>.
            </p>
            <p>
              Grabmux tests each new version before it uses it and keeps the one before, so you can
              go back.
            </p>
          </>
        ),
      },
      {
        heading: 'Without asking each time',
        needs: 'keepWorking',
        content: (
          <p>
            Switch on <Press>Keep downloads working by itself</Press> in the same place. Grabmux
            then renews the engine once a day when it is needed and nothing is being saved. Grabmux
            itself still asks you first.
          </p>
        ),
      },
      {
        heading: 'When nothing helps',
        content: (
          <p>
            Preview versions of yt-dlp have repairs earlier than stable ones, but they can also have
            new faults. You choose them in the same place.
          </p>
        ),
      },
    ],
    related: ['/docs/messages', 'install-on-windows', '/reliability'],
    written,
  },
  {
    id: 'what-grabmux-can-do',
    group: 'start',
    name: 'Find a function in the app',
    title: 'What Grabmux can do: find every function in the app',
    description:
      'Settings in Grabmux has a list of everything the app can do, with a search and the way to each function. It also shows what an update brought.',
    lead: (
      <>
        Open <Press>Settings</Press>, <Press>Help</Press> and then{' '}
        <Press>What Grabmux can do</Press>. It lists every function of the app you have.
      </>
    ),
    functions: ['whatItCanDo', 'giveGrabmux'],
    words: 'functions features list hints tips new in this version share friend recommend',
    sections: [
      {
        heading: 'Search it',
        content: (
          <p>
            Type what you want to do, like mp3 or auto download. A press on a line shows where the
            function is, and <Press>Open</Press> leads you there.
          </p>
        ),
      },
      {
        heading: 'After an update',
        content: (
          <p>
            One line above your videos says what is new. Now and then a short hint names a function
            that fits what you do. Close it, and it does not come back.
          </p>
        ),
      },
      {
        heading: 'Show Grabmux to a friend',
        needs: 'giveGrabmux',
        content: (
          <p>
            In the same place, <Press>Send Grabmux to a friend</Press> shares the address of this
            website. On a PC it also shows a code for the camera of a phone.
          </p>
        ),
      },
    ],
    related: ['', 'pc-and-phone'],
    written,
  },
]
