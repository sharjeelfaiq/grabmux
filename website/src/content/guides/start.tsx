import { Code, If, Know, On, Permission, Press, Table, To } from '@/components/guide-parts'
import { Shot } from '@/components/shot'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import type { Guide } from '@/content/guide'
import { has, hasOn, isPcAhead, newest, android } from '@/lib/site'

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
    hasOn('windows', 'mouse')
      ? 'Copy it and press Paste, or drag it into the window.'
      : 'Copy it and press Paste.',
    'The same, or Share in the app where you watch.',
  ],
  [
    'While you do other things',
    hasOn('windows', 'background')
      ? 'Close the window and let it keep running beside the clock. It keeps the PC awake until the download ends.'
      : 'Keep Grabmux open. It keeps the PC awake until the download ends.',
    'It goes on in other apps and with the screen off. Android 15 and newer allow about 6 hours of this a day.',
  ],
  ...(has('touches')
    ? [
        [
          'Going back',
          hasOn('windows', 'mouse') ? 'The back button of the mouse, or Esc.' : 'The Back button.',
          hasOn('android', 'swipe')
            ? 'A swipe to the right, or the way back of Android.'
            : 'The way back of Android.',
        ],
      ]
    : []),
  ...(has('larger')
    ? [
        [
          'Larger words',
          'Hold Ctrl and press +.',
          'Grabmux takes the size that you chose in the settings of Android.',
        ],
      ]
    : []),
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

const ON_A_PHONE = [
  ['Swipe left or right on Saved, Statuses or Downloading', 'You go to the part beside it.'],
  ['Swipe to the right on any other page, such as Settings', 'You go one step back.'],
  ['Press the part that is open once more', 'You are at the top of its page again.'],
  ['Pull a panel down', 'It closes, and nothing is started.'],
  ['Hold a saved picture or a status', 'You choose it. Drag on to choose more.'],
  ['Hold a waiting video and drag it', 'It gets another place in the queue.'],
  ['Pull up the line of a playing sound', 'Its large view opens.'],
  ['Swipe that line to the side', 'You hear the next one, or the one before.'],
  ['Hold the icon of Grabmux', 'You go straight to Paste, Statuses or Downloading.'],
]
const ON_A_PC = [
  ['The back button of the mouse, or Alt and ←', 'You go one step back.'],
  [
    'Drop a link from your browser on the window',
    'Grabmux shows its video, as if you had pasted it.',
  ],
  ['Right click on a video', 'Its menu opens. The menu key or Shift and F10 do the same.'],
  ['Right click in a field', 'You can cut, copy and paste there.'],
  ['Click pictures while you hold Ctrl or Shift', 'You choose several. Ctrl and A takes all.'],
  ['Drag a saved picture into another program', 'That program gets the file.'],
  ['Drag a waiting video', 'It gets another place in the queue.'],
  ['↑, ↓ and Enter in a menu', 'You choose without the mouse. Esc closes it.'],
  ['Ctrl and +, − or 0', 'Everything gets larger, smaller or normal again.'],
]

export const START: Guide[] = [
  {
    id: '',
    group: 'start',
    name: 'Quick start',
    title: 'Grabmux docs: save your first video in five steps',
    description: has('windows10')
      ? 'Install Grabmux on a PC with Windows 10 or 11 or on an Android phone, save your first video in five steps, and find the file afterwards.'
      : 'Install Grabmux on a PC with Windows 11 or on an Android phone, save your first public video in five steps, and find the file afterwards.',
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
                with 64-bit <If has="windows10">Windows 10 or </If>Windows 11
              </li>
              <li>
                <TextLink href="/docs/install-on-android">Install on Android</TextLink>, for phones
                and tablets with Android{' '}
                <If has="android8" otherwise="10">
                  8
                </If>{' '}
                or newer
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
              <li>
                Open Grabmux. The first time, read the note about permission and press{' '}
                <Press>I understand</Press>.
              </li>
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
            <If has="look">
              . In Grabmux, a small point beside <Press>Saved</Press> tells you that something new
              is there.
            </If>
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
    title: has('windows10')
      ? 'Install Grabmux on Windows 10 or 11, and what the warning means'
      : 'Install Grabmux on Windows 11, and what to do at the warning',
    description: has('windows10')
      ? 'How to install Grabmux on a PC with 64-bit Windows 10 or 11: check the file, get past the blue warning, and update or remove the app later.'
      : 'How to install Grabmux on a PC with 64-bit Windows 11: check the file, get past the blue warning, and update or remove the app later.',
    lead: (
      <If
        has="windows10"
        otherwise="For PCs with 64-bit Windows 11. Windows 10 has not been tested."
      >
        For PCs with 64-bit Windows 11, or with Windows 10 in its last version, 22H2.
      </If>
    ),
    functions: ['save'],
    words:
      'windows 10 setup exe installer smartscreen protected your pc unknown publisher hash checksum sha256 uninstall remove update smart app control',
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
            <If has="terminal">
              <p>
                It asks whether you want the{' '}
                <TextLink href="/docs/save-from-a-terminal">command for a terminal</TextLink>. Most
                people can say no.
              </p>
            </If>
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
              If Smart App Control is on, Windows may block the installer completely.{' '}
              <If has="store" otherwise="Then Grabmux cannot be installed on that PC for now.">
                Then take the version from the{' '}
                <TextLink href="/docs/microsoft-store">Microsoft Store</TextLink>.
              </If>{' '}
              Please do not turn off any protection for it.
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
    related: ['install-on-windows-10', 'keep-it-up-to-date', 'microsoft-store'],
    written,
  },
  {
    id: 'install-on-windows-10',
    group: 'start',
    name: 'Use Grabmux on Windows 10',
    short: 'Windows 10',
    title: 'Use Grabmux on Windows 10: what it needs',
    description:
      'Grabmux works on PCs with Windows 10 in its last version, 22H2. How to see which version you have, how to install Grabmux, and what is different.',
    lead: 'Grabmux works on 64-bit PCs with the last version of Windows 10, which is called 22H2.',
    functions: ['windows10'],
    words: 'windows 10 22h2 old pc version requirements support end security updates 64-bit',
    sections: [
      {
        heading: 'See which version you have',
        content: (
          <p>
            Open the Windows settings, then System and About. The version stands there, and also
            whether your Windows has 64 bits. If it is older than 22H2, let Windows update first.
          </p>
        ),
      },
      {
        heading: 'Install it',
        content: (
          <p>
            The installer and the steps are the same as{' '}
            <TextLink href="/docs/install-on-windows">on Windows 11</TextLink>, also the warning. To
            remove Grabmux, open Apps in the Windows settings. The list there is called Apps &amp;
            features.
          </p>
        ),
      },
      {
        heading: 'What is different',
        content: (
          <Bullets>
            <li>
              When a video is saved, you hear the sound of Windows and not the one of Grabmux.
              Windows 10 does not tell programs when you want quiet.
            </li>
            <li>
              Microsoft repairs the security of Windows 10 at home until October 2027, for people
              who signed up for it.
            </li>
          </Bullets>
        ),
      },
    ],
    related: ['install-on-windows', 'install-with-winget', 'keep-it-up-to-date'],
    written: '2026-12-30',
  },
  {
    id: 'microsoft-store',
    group: 'start',
    name: 'Install from the Microsoft Store',
    short: 'Microsoft Store',
    title: 'Install Grabmux from the Microsoft Store on a PC',
    description:
      'Get Grabmux from the Microsoft Store, where Windows shows no warning. What is different from the installer, and how to take your history along.',
    lead: 'It is the same app. Microsoft signs this version, so Windows does not warn you.',
    functions: ['store'],
    words: 'store smart app control smartscreen signed msix warning update history both versions',
    sections: [
      {
        heading: 'Install it',
        content: (
          <Steps>
            <li>Open the Microsoft Store on your PC and search for Grabmux.</li>
            <li>
              Press <Press>Install</Press>.
            </li>
            <li>Open Grabmux from the Start menu.</li>
          </Steps>
        ),
      },
      {
        heading: 'What is different',
        content: (
          <Bullets>
            <li>
              The Store brings new versions of Grabmux. So there is no button for it in{' '}
              <To name="versions" />.
            </li>
            <li>
              Grabmux still{' '}
              <TextLink href="/docs/keep-it-up-to-date">renews yt-dlp and Deno</TextLink> itself, as
              in the other version.
            </li>
            <li>It can also be installed while Smart App Control is on.</li>
            <li>
              If you remove it, Windows deletes its settings and its history without asking.{' '}
              <TextLink href="/docs/move-to-a-new-device">Make a copy first</TextLink>. The videos
              you saved are kept.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'If you have the other version already',
        content: (
          <>
            <p>
              Grabmux offers once to take your history, your settings and your collections along.
              The videos stay where they are.
            </p>
            <p>
              Both versions can be on one PC. One tells you that the other is there, and only one of
              them works at a time. You can then remove the old one.
            </p>
          </>
        ),
      },
    ],
    related: ['install-on-windows', 'install-with-winget', 'keep-it-up-to-date'],
    written: '2026-12-30',
  },
  {
    id: 'install-with-winget',
    group: 'start',
    name: 'Install with winget',
    title: 'Install Grabmux on a PC with one winget command',
    description:
      'winget is a part of Windows that installs programs with a command. One line in PowerShell installs Grabmux, others update or remove it.',
    lead: 'winget is a part of Windows that installs programs with a command.',
    functions: ['winget'],
    words: 'package manager command line powershell terminal install upgrade uninstall',
    sections: [
      {
        heading: 'Install it',
        content: (
          <>
            <p>Open PowerShell and run:</p>
            <Code>winget install SharjeelFaiq.Grabmux</Code>
            <p>
              winget gets the same installer as{' '}
              <TextLink href="/download">the download page</TextLink> and checks that nobody has
              changed it. No administrator is needed.
            </p>
          </>
        ),
      },
      {
        heading: 'Update it',
        content: (
          <>
            <p>
              Grabmux tells you about new versions and installs them when you say so. This command
              does the same, and you can use both:
            </p>
            <Code>winget upgrade SharjeelFaiq.Grabmux</Code>
            <p>A new version can reach winget some days later.</p>
          </>
        ),
      },
      {
        heading: 'Remove it',
        content: (
          <>
            <Code>winget uninstall SharjeelFaiq.Grabmux</Code>
            <p>The videos you saved are kept.</p>
          </>
        ),
      },
    ],
    related: ['install-on-windows', 'keep-it-up-to-date'],
    written: '2026-12-30',
  },
  {
    id: 'install-on-android',
    group: 'start',
    name: 'Install on Android',
    title: 'Install Grabmux on an Android phone or tablet',
    description: `How to install Grabmux on a phone or tablet with Android ${has('android8') ? 8 : 10} or newer, why Android asks first, and how to check the file or remove the app.`,
    lead: (
      <>
        For 64-bit phones and tablets with Android{' '}
        <If has="android8" otherwise="10">
          8
        </If>{' '}
        or newer.
      </>
    ),
    functions: ['save', 'android8'],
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
        heading: 'On Android 8 and 9',
        needs: 'android8',
        content: (
          <>
            <p>
              When you save the first file, Android asks whether Grabmux may write to your storage.
              If you say no, choose a folder instead. Newer versions do not ask this.
            </p>
            <p>
              What they cannot do is left out, and Grabmux says so. Google no longer repairs their
              security.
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
    lead: 'On a phone, Share is the shortest way. A copied link is filled in by itself, also on a PC.',
    functions: ['share', 'copiedLink', 'iconMenu', 'mouse'],
    words:
      'share menu youtube app tiktok clipboard copied link shortcut icon hold panel open in grabmux drag drop',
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
                Grabmux opens as{' '}
                <TextLink href="/docs/panel-for-a-shared-link">a small panel</TextLink> above the
                app where you watch. You stay in that app.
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
              is saved before you press <Press>Download</Press>. Anything else you copied is ignored
              and never kept.
            </p>
            <p>
              You can switch this off in Settings, under{' '}
              <If has="look" otherwise={<Press>Copied links</Press>}>
                <Press>App</Press> and then <Press>Use copied links</Press>
              </If>
              .
            </p>
            <On system="Windows">
              Windows can also tell you as soon as you copy a link, if you choose it there.
            </On>
            <On system="Android">Android may tell you that Grabmux read what you copied.</On>
          </>
        ),
      },
      {
        heading: 'By dragging it, on a PC',
        needs: 'mouse',
        content: (
          <p>Drag a link out of your browser and drop it anywhere on the window of Grabmux.</p>
        ),
      },
      {
        heading: 'From the icon',
        needs: 'iconMenu',
        content: (
          <p>
            Hold the icon of Grabmux on your phone to see <Press>Paste</Press>,{' '}
            <Press>Statuses</Press> and <Press>Downloading</Press>.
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
    related: ['panel-for-a-shared-link', 'save-several-videos', '/sites'],
    written,
  },
  {
    id: 'panel-for-a-shared-link',
    group: 'start',
    name: 'Save from the small panel on your phone',
    short: 'The panel after Share',
    title: 'Share a video to Grabmux and save it from the small panel',
    description:
      'Share a video to Grabmux on your phone, and a small panel opens above the app where you watch. How to save from it, close it, or open the whole app.',
    lead: 'After Share, Grabmux opens as a small panel. The app where you watch stays behind it.',
    functions: ['shareSheet', 'panelStays'],
    words: 'share sheet panel popup window small close stay open progress whole app android',
    sections: [
      {
        heading: 'Save from it',
        content: (
          <>
            <Steps>
              <li>
                Tap <Press>Share</Press> in the app where you watch, and choose Grabmux.
              </li>
              <li>
                Drag along the line to change the quality. <Press>More</Press> has the other
                choices.
              </li>
              <li>
                Press <Press>Download</Press>, or <Press>Later</Press> for the queue.
              </li>
            </Steps>
            <p>
              The button then shows how far it is. <Press>Undo</Press> takes the download back.
            </p>
          </>
        ),
      },
      {
        heading: 'It stays open',
        needs: 'panelStays',
        content: (
          <>
            <p>
              The panel never closes by itself. When the video is saved, it says so, and you can
              watch or share the video from there.
            </p>
            <p>
              You can close it at any time, and the download goes on. The notification then shows
              how far it is. It also goes on when you turn off the screen or use another app.
            </p>
            <p>
              Share the next video, and its panel takes the place of the first one. Both are saved.
              If a download fails, the panel says so and leads you to the reason.
            </p>
            <p>
              If you pasted the link in Grabmux itself, Download leads you to{' '}
              <Press>Downloading</Press>.
            </p>
          </>
        ),
      },
      {
        heading: 'Close it',
        content: (
          <p>
            Press <Press>Close</Press>, pull it down, go back, or press beside it. Before you press
            Download, nothing is saved.
          </p>
        ),
      },
      {
        heading: 'Use the whole app',
        content: (
          <p>
            For a list or a live stream, press <Press>Open Grabmux</Press> there. If you always want
            the whole app, switch off <Press>Show a small panel when sharing</Press> in Settings,
            under <Press>App</Press>.
          </p>
        ),
      },
    ],
    related: ['share-to-grabmux', 'notifications-and-sounds', 'keep-running'],
    written: '2026-12-30',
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
    functions: ['save', 'appsPage'],
    words:
      'difference compare windows android screen off background battery six hours iphone mac linux',
    sections: [
      {
        content: (
          <>
            <Table
              name="Windows and Android compared"
              head={['What differs', 'Windows', 'Android']}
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
      {
        heading: 'Get the other one',
        needs: 'appsPage',
        content: (
          <p>
            In Settings, <Press>Apps</Press> shows the phone app and the Windows app, and which one
            you are using. A phone sends the address to your PC. A PC shows a code for the camera of
            your phone. The terminal and the AI apps stand there too. Both are parts of the Windows
            app.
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
            <li>It has no ads, and saving videos is free.</li>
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
          <>
            <p>
              It downloads and installs a new version only when you say so. Press{' '}
              <Press>Download new version</Press>, and then <Press>Restart and install</Press> on a
              PC or <Press>Install</Press> on a phone. There, Android asks you once more.
            </p>
            <p>
              Your settings, your saved videos and the queue stay.{' '}
              <TextLink href="/releases">What is new in each version</TextLink>
            </p>
            <If has="store">
              <p>If you got Grabmux from the Microsoft Store, the Store brings new versions.</p>
            </If>
          </>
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
          <>
            <p>
              Switch on <Press>Keep downloads working by itself</Press> in the same place. Grabmux
              then looks for a new engine once a day and renews it while nothing is being saved. On
              a PC it renews Deno too, a program that yt-dlp needs.
            </p>
            <p>
              This is off at first. When there is a new engine for the first time, you can also
              press <Press>Always do this</Press>. An update of Grabmux itself still waits for you.
            </p>
          </>
        ),
      },
      {
        heading: 'When nothing helps',
        content: (
          <p>
            <Press>Preview</Press> versions of yt-dlp have repairs earlier than{' '}
            <Press>Stable</Press> ones, but they can also have new faults. You choose them in the
            same place.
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
            function is or how to use it, often with a button that leads you there. On a phone, the
            list is also behind <Press>Search</Press>.
          </p>
        ),
      },
      {
        heading: 'After an update',
        content: (
          <p>
            One line above your videos says what is new. Now and then a short hint names a function
            that fits what you do, at most one a day. Close it, and it does not come back. All of
            this is counted on your device and sent nowhere.
          </p>
        ),
      },
      {
        heading: 'When a message is not clear',
        content: (
          <p>
            Press <Press>What this means</Press> below it. That opens the page about this message in
            your browser.
          </p>
        ),
      },
      {
        heading: 'Show Grabmux to a friend',
        needs: 'giveGrabmux',
        content: (
          <p>
            In Settings, under <Press>Help</Press>, <Press>Send Grabmux to a friend</Press> has one
            sentence with the address of this website. On a phone you choose the app and the person.
            On a PC you copy it, or let the camera of a phone read the code. Grabmux sends nothing
            by itself.
          </p>
        ),
      },
    ],
    related: ['touches-and-keys', '/docs/messages', '/docs/report-a-problem'],
    written,
  },
  {
    id: 'touches-and-keys',
    group: 'start',
    name: 'Use touches, the mouse and keys',
    short: 'Touches, mouse and keys',
    title: 'Touches on a phone, mouse and keys on a PC in Grabmux',
    description:
      'Swipe between the parts of Grabmux and pull panels down on a phone. On a PC, go back with the mouse, drop links and open menus with a right click.',
    lead: 'These ways are quicker, but you never need them. Everything has a button too.',
    functions: ['touches', 'swipe', 'mouse'],
    words:
      'gesture swipe pull drag drop hold back shortcut keyboard keys right click context menu mouse button vibration',
    sections: [
      {
        heading: 'On a phone',
        needs: 'swipe',
        content: (
          <>
            <Table
              name="Touches on a phone"
              head={['What you do', 'What happens']}
              rows={ON_A_PHONE}
            />
            <p>
              A light tap in your hand tells you that holding or pulling counts now. You feel it
              only if Android gives such an answer to touches on your phone.
            </p>
          </>
        ),
      },
      {
        heading: 'On a PC',
        needs: 'mouse',
        content: (
          <>
            <Table
              name="Mouse and keys on a PC"
              head={['What you do', 'What happens']}
              rows={ON_A_PC}
            />
            <p>
              If you typed a name or a time and did not save it yet, going back stops there first.
            </p>
          </>
        ),
      },
      {
        heading: 'While a video plays',
        content: (
          <p>
            Then other touches and keys count. They are in{' '}
            <TextLink href="/docs/watch">Watch saved videos</TextLink>, and in the app under{' '}
            <Press>Options</Press>.
          </p>
        ),
      },
    ],
    related: ['watch', 'change-the-look', 'what-grabmux-can-do'],
    written: '2026-12-30',
  },
  {
    id: 'change-the-look',
    group: 'start',
    name: 'Change how Grabmux looks',
    short: 'Look and size',
    title: 'Light or dark, colors and larger words in Grabmux',
    description:
      'Choose a light or a dark look for Grabmux on your PC or phone, or let it follow your device. It also says how to make words and buttons larger.',
    lead: 'Grabmux is light or dark like your device. You can also choose one of them yourself.',
    functions: ['theme', 'wallpaper', 'larger', 'tablet'],
    words:
      'theme dark mode light night colour color wallpaper zoom font size bigger text contrast accessibility tablet',
    sections: [
      {
        heading: 'Light or dark',
        content: (
          <p>
            Open <Press>Settings</Press>, then <Press>App</Press> and <Press>Theme</Press>. Choose{' '}
            <Press>Light</Press> or <Press>Dark</Press>. To follow your device again, choose{' '}
            <Press>Same as Windows</Press> or <Press>Same as the phone</Press>.
          </p>
        ),
      },
      {
        heading: 'The colors of your wallpaper',
        needs: 'wallpaper',
        content: (
          <p>
            On a phone with Android 12 or newer, <Press>Colors of the wallpaper</Press> is in the
            same place. Grabmux then has the same colors as your other apps, and changes them
            together with your wallpaper. Its logo stays yellow.
          </p>
        ),
      },
      {
        heading: 'Larger words and buttons',
        content: (
          <>
            <If has="larger">
              <On system="Windows">
                Hold Ctrl and press + or −. Ctrl and 0 brings the normal size back. Grabmux keeps
                the size for the next start. The contrast themes of Windows work in Grabmux too.
              </On>
            </If>
            <On system="Android">
              Choose the size of words in the settings of Android. Grabmux follows it
              <If has="look" on="android">
                , also at 200%
              </If>
              .
            </On>
          </>
        ),
      },
      {
        heading: 'Without motion',
        needs: 'touches',
        content: (
          <p>
            If you switched off animations in Windows or Android, nothing moves in Grabmux either.
          </p>
        ),
      },
      {
        heading: 'On a tablet',
        needs: 'tablet',
        content: (
          <p>
            Paste and the parts of Grabmux stand at the left edge there. On a large tablet, Settings
            has its groups at the left and the lines of the open one beside them.
          </p>
        ),
      },
    ],
    related: ['use-your-language', 'touches-and-keys', 'pc-and-phone'],
    written: '2026-12-30',
  },
  {
    id: 'use-your-language',
    group: 'start',
    name: 'Use Grabmux in your language',
    short: 'Your language',
    title: 'Use Grabmux in your language, also from right to left',
    description:
      'Grabmux takes the language of your PC or phone if it has it. How to choose another one, what stays in English, and how Arabic and Urdu are shown.',
    lead: 'Grabmux takes the language of your device. If it does not have that language, it is in English.',
    functions: ['languages', 'rightToLeft', 'websiteLanguages'],
    words:
      'language translate translation english urdu arabic right to left rtl foreign change locale',
    sections: [
      {
        heading: 'Choose another language',
        content: (
          <p>
            The choice is in Settings, with every language that Grabmux has. It changes all pages,
            messages and notifications. Numbers and dates change too. If Grabmux has to start again
            for it, it says so.
          </p>
        ),
      },
      {
        heading: 'What stays as it is',
        content: (
          <Bullets>
            <li>The titles and texts of your videos, and the names of your files</li>
            <li>
              The <TextLink href="/docs/save-from-a-terminal">terminal</TextLink>, the logs and the
              answers for other programs, which are in English
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'Arabic and Urdu',
        needs: 'rightToLeft',
        content: (
          <>
            <p>
              The whole app is laid out from right to left, with its menus, lists and arrows. Swipes
              turn around too. Where a guide says to the right, swipe to the left.
            </p>
            <p>
              The picture of a video, its line for the place, and the buttons to play and pause stay
              as they are. A title in another language stands on its own side.
            </p>
          </>
        ),
      },
      {
        heading: 'This website',
        needs: 'websiteLanguages',
        content: (
          <p>
            You can change the language on every page. Each language has its own addresses, and the
            website never changes the language by itself. A page that is not translated is there
            only in English.
          </p>
        ),
      },
      {
        heading: 'If something is translated wrongly',
        content: (
          <p>
            Someone who grew up with the language has read each one, but mistakes can remain.{' '}
            <TellUs verb="Tell us" />
          </p>
        ),
      },
    ],
    related: ['change-the-look', 'pc-and-phone', '/docs/report-a-problem'],
    written: '2026-12-30',
  },
]
