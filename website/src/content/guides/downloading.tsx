import { MAX_LINKS } from '@app/facts/sites/video-link'
import { If, Know, On, Only, Press, Table, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { has, hasOn } from '@/lib/site'

const written = '2026-12-27'
const isNew = hasOn('windows', 'look') || hasOn('android', 'look')
const canHide = hasOn('windows', 'background')

/** The bold word at the beginning of a row that waits. */
const STATES = [
  [<Press key="1">Waiting</Press>, 'Its turn comes by itself.'],
  [<Press key="2">Paused</Press>, 'It waits until you press Start all.'],
  [<Press key="3">Planned</Press>, 'It waits for the time that you chose.'],
  [
    <Press key="4">Waits for Wi-Fi</Press>,
    'The connection can cost data, and you do not want that.',
  ],
  [
    <Press key="5">Waits for a connection</Press>,
    'The internet is gone. It goes on when it is back.',
  ],
  [<Press key="6">Failed</Press>, 'It was not saved. The reason stands beside it.'],
]

export const DOWNLOADING: Guide[] = [
  {
    id: 'save-several-videos',
    group: 'downloading',
    name: 'Save several videos in a row',
    short: 'Several videos',
    title: 'Save several videos in a row with the queue of Grabmux',
    description: has('twoAtOnce')
      ? 'Paste up to 100 links at once, and Grabmux saves the videos by itself. How to fill the queue, start it, and what happens when a video fails.'
      : 'Paste up to 100 links at once, and Grabmux saves the videos one after another. How to fill the queue, start it, and what happens when a video fails.',
    lead: has('twoAtOnce')
      ? `Paste up to ${MAX_LINKS} links at once, and the queue saves them by itself.`
      : `Paste up to ${MAX_LINKS} links at once, and the queue saves them one after another.`,
    functions: ['queue'],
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
        heading: 'Two at once',
        needs: 'twoAtOnce',
        content: (
          <p>
            Videos of one site come one after another. From different sites,{' '}
            <TextLink href="/docs/two-videos-at-once">two are saved at the same time</TextLink>.
          </p>
        ),
      },
      {
        heading: 'When one fails',
        content: (
          <>
            <p>
              The next one follows. Where another attempt can help, the failed one has a{' '}
              <Press>Try again</Press> button.
              <If has="look"> Failed videos stand above the others, under Not saved.</If>
            </p>
            <p>
              A full drive or a lost connection would stop every video. The queue then waits, says
              why, and keeps its order.{' '}
              <TextLink href="/docs/messages">What a message means</TextLink>
            </p>
          </>
        ),
      },
      {
        heading: 'After a restart',
        content: <p>The queue is still there. It waits until you start it again.</p>,
      },
    ],
    related: ['change-the-queue', 'links-from-a-text-file', 'start-later'],
    written,
  },
  {
    id: 'two-videos-at-once',
    group: 'downloading',
    name: 'Save two videos at the same time',
    short: 'Two at the same time',
    title: 'Save two videos at the same time from different sites',
    description:
      'Grabmux saves two videos at once if they come from different sites, so a short clip does not wait for a long film. How it works, and how to stop it.',
    lead: 'Two videos are saved at the same time if they come from different sites. So a short clip does not wait for a long film.',
    functions: ['twoAtOnce'],
    words: 'parallel two at once simultaneous same time faster queue different sites several',
    sections: [
      {
        heading: 'How it works',
        content: (
          <Bullets>
            <li>
              It begins by itself when videos of two sites are in{' '}
              <TextLink href="/docs/save-several-videos">the queue</TextLink>.
            </li>
            <li>
              Videos of one site always wait for each other, because many requests at once can make
              a site block you.
            </li>
            <li>There are never more than two. A recording of a live stream counts as one.</li>
            <li>A speed limit counts for both together.</li>
          </Bullets>
        ),
      },
      {
        heading: 'See and stop them',
        content: (
          <>
            <p>
              <Press>Downloading</Press> shows how far each one is, and each has its own{' '}
              <Press>Cancel</Press>. If one fails, the other goes on. After a lost connection, both
              go on.
            </p>
            <On system="Windows">The taskbar shows one percentage for both.</On>
            <On system="Android">The notification names both, and you can stop each one there.</On>
          </>
        ),
      },
      {
        heading: 'When only one is saved',
        content: (
          <p>
            On a hot phone, or with little battery or memory, Grabmux saves one at a time. Joining
            and converting also happen one after the other.
          </p>
        ),
      },
      {
        heading: 'Switch it off',
        content: (
          <p>
            Switch off <Press>Save two at once from different sites</Press> in Settings.
          </p>
        ),
      },
    ],
    related: ['save-several-videos', 'change-the-queue', 'data-and-speed'],
    written: '2026-12-30',
  },
  {
    id: 'change-the-queue',
    group: 'downloading',
    name: 'Change what waits in the queue',
    short: 'Change the queue',
    title: 'Change the order and the quality of waiting videos',
    description:
      'Put a waiting video first, give it another quality, or take it out of the queue of Grabmux. How to bring back what you removed by mistake.',
    lead: isNew
      ? 'Drag a waiting video to another place. Everything else is behind its three dots.'
      : 'Move a waiting video, give it another quality, or remove it.',
    functions: ['queue'],
    words:
      'order sort drag move first top end quality remove undo paused waiting planned failed state reorder',
    sections: [
      {
        heading: 'Change the order',
        content: isNew ? (
          <>
            <On system="Windows">Drag the video with the mouse.</On>
            <On system="Android">Hold the video until it lifts, then move it.</On>
            <p>
              The three dots do the same with <Press>Move up</Press>, <Press>Move down</Press>,{' '}
              <Press>To the top</Press> and <Press>To the end</Press>. A playlist moves as one.
            </p>
          </>
        ) : (
          <p>
            Press <Press>Change list</Press>. Each video then has <Press>Move up</Press> and{' '}
            <Press>Move down</Press>.
          </p>
        ),
      },
      {
        heading: 'Change the quality',
        content: (
          <p>
            {isNew ? (
              <>
                Choose <Press>Change quality</Press> behind the three dots.
              </>
            ) : (
              <>
                After <Press>Change list</Press>, each video can also get another quality.
              </>
            )}{' '}
            <Press>Change all waiting videos</Press> does it for all of them. A video that is being
            saved cannot be changed.
          </p>
        ),
      },
      {
        heading: 'Remove, and undo',
        content: (
          <p>
            <Press>Remove</Press> takes a video out. <Press>Undo</Press> brings it back to its
            place.{' '}
            {isNew
              ? 'The line with Undo stays until you close it or go on to something else.'
              : 'It is there for about 10 seconds.'}
          </p>
        ),
      },
      {
        heading: 'What the words mean',
        needs: 'look',
        content: (
          <Table name="The words beside waiting videos" head={['Word', 'Meaning']} rows={STATES} />
        ),
      },
    ],
    related: ['save-several-videos', 'start-later', 'data-and-speed'],
    written: '2026-12-30',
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
              Grabmux has to be running and the PC has to be on.
              <If has="background"> The window can be closed, if Grabmux keeps running.</If> A tick
              keeps the PC awake until then.
            </On>
            <On system="Android">
              You can close Grabmux until then. Android may ask once whether Grabmux may start by
              itself. It can also stop a long queue after about 6 hours.
            </On>
            <p>It counts for one time. For the next night, set it again.</p>
            <p>
              If the time was missed, Grabmux says so and offers <Press>Start now</Press>.
            </p>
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
        content: (
          <If
            has="look"
            otherwise={
              <p>
                Grabmux tries three more times. After that it keeps the unfinished files, and you
                can continue later.
              </p>
            }
          >
            <p>
              Grabmux tries three more times. Then it waits, and goes on by itself when the
              connection is back.
            </p>
          </If>
        ),
      },
      {
        heading: 'When you cancel',
        content: (
          <p>
            Grabmux asks whether to keep the unfinished files. Keep them if you may go on later.{' '}
            <Press>Undo</Press> goes on at once, if you stopped it by mistake.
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
    related: ['save-several-videos', 'free-space', '/help/network'],
    written,
  },
  {
    id: 'free-space',
    group: 'downloading',
    name: 'How much free space does a video need?',
    short: 'Free space',
    title: 'How much free space Grabmux needs to save a video',
    description: has('joinWhileSaving')
      ? 'How much space a video needs while Grabmux saves it, what happens when the drive or the phone is full, and how to go on without starting again.'
      : 'Why a video needs about twice its size for a while, what happens when the drive or the phone is full, and how to go on without starting again.',
    lead: 'Grabmux looks at the free space before it starts, and tells you if a video does not fit.',
    functions: ['continue', 'joinWhileSaving'],
    words:
      'disk drive storage memory full space size twice double free sd card usb stick fat32 4 gb limit',
    sections: [
      ...(has('joinWhileSaving')
        ? []
        : [
            {
              heading: 'Twice the size for a while',
              content: (
                <p>
                  Many sites send picture and sound apart. Grabmux saves both, joins them into one
                  file and checks it. Until then, a video needs about twice its size. After that,
                  only the finished file stays. Sound alone needs less.
                </p>
              ),
            },
          ]),
      {
        heading: 'A little more than the video',
        needs: 'joinWhileSaving',
        content: (
          <>
            <p>
              Many sites send picture and sound apart. Grabmux joins them while they arrive, so most
              videos need little more than their own size. They are ready a few seconds after the
              last part.
            </p>
            <p>
              A cover, a title or subtitles inside the file need more for a while. Live streams and
              some other kinds still need about twice their size. Grabmux counts with that before it
              starts.
            </p>
          </>
        ),
      },
      {
        heading: 'When it is full',
        content: (
          <>
            <p>
              The download pauses and keeps what it has. Free some space, or press{' '}
              <Press>Change folder</Press>. Then press <Press>Continue download</Press>.
            </p>
            <If has="look">
              <p>
                With no space at all, Grabmux itself cannot open. It then says that the device is
                full.
              </p>
            </If>
          </>
        ),
      },
      {
        heading: 'Sticks and memory cards',
        needs: 'look',
        content: (
          <p>
            Many take no file over 4 GB, however much space is free. Grabmux says so before it
            starts. Choose another folder or a lower quality.
          </p>
        ),
      },
    ],
    related: ['/help/disk-full', '/help/file-too-large', 'continue-a-download'],
    written: '2026-12-30',
  },
  {
    id: 'keep-running',
    group: 'downloading',
    name: 'Let Grabmux work in the background',
    short: 'In the background',
    title: 'Let Grabmux save videos while you do something else',
    description: canHide
      ? 'Close the window on a PC or turn off the screen of your phone, and the downloads go on. How to choose this, and what to do if a phone stops them.'
      : 'Turn off the screen of your phone or use other apps, and the downloads go on. What a PC needs for it, and how long Android lets an app work.',
    lead: canHide
      ? 'Downloads go on while you do something else, on a PC beside the clock and on a phone with the screen off.'
      : 'Downloads go on while you do something else, on a phone also with the screen off.',
    functions: ['goesOn', 'background', 'phoneSteps'],
    words:
      'background tray hidden minimise close window screen off battery beside clock exit quit sleep awake stopped',
    sections: [
      {
        heading: 'On a PC',
        content: (
          <>
            <If has="background" otherwise={<p>Leave the window open, also behind others.</p>}>
              <p>
                Close the window, and Grabmux asks: <Press>Keep running</Press> or{' '}
                <Press>Exit</Press>. When it keeps running, its icon is beside the clock, maybe
                behind the small arrow there. Point at it to see how far the download is. A click
                brings the window back. A minimised window goes there too.
              </p>
              <p>
                Your answer can count for every next time. Change it in <Press>Settings</Press>,{' '}
                <Press>App</Press> and then <Press>Close button</Press>. Grabmux never starts with
                Windows by itself.
              </p>
            </If>
            <p>
              While it saves, Grabmux keeps the PC awake, also with the screen off. A laptop on
              battery can still go to sleep.
            </p>
          </>
        ),
      },
      {
        heading: 'On a phone',
        content: (
          <>
            <p>
              Use other apps or turn the screen off. A notification shows how far the download is,
              and you can cancel it there.
            </p>
            <If
              has="look"
              on="android"
              otherwise={<p>Android 15 and newer allow about 6 hours of this a day.</p>}
            >
              <p>
                Start long downloads with Grabmux open. Then Android 14 and newer set no limit of
                hours. After a start at a set time, Android can stop them after about 6 hours.
              </p>
            </If>
          </>
        ),
      },
      {
        heading: 'If your phone stops it',
        needs: 'phoneSteps',
        content: (
          <p>
            Some phones end apps to save battery. Grabmux says so when you open it again.{' '}
            <Press>Continue all</Press> goes on, and <Press>How to prevent it</Press> shows the
            steps for your phone.
          </p>
        ),
      },
    ],
    related: ['notifications-and-sounds', 'start-later', 'live-streams'],
    written,
  },
  {
    id: 'notifications-and-sounds',
    group: 'downloading',
    name: 'Know when a video is saved',
    short: hasOn('windows', 'sounds') ? 'Notifications and sounds' : 'Notifications',
    title: 'Get a notification when Grabmux has saved a video',
    description:
      'Grabmux tells you when a video was saved or needs you, also while another app is open. What it shows, where the progress is, and how to turn it off.',
    lead: 'Grabmux tells you when a video was saved or not, while another app or window is in front.',
    functions: ['notifications', 'sounds', 'noticeSteps', 'statusBar'],
    words:
      'notification sound message alert finished done quiet mute silent taskbar status bar progress percentage live update lock screen',
    sections: [
      {
        heading: 'What it tells you',
        content: (
          <>
            <p>
              Each single video has a notification. A queue has only one, at its end or when it
              stops. A press on it opens the right page.
            </p>
            <p>
              {' '}
              Switch them on or off in <To name="notifications" />. Newer phones also ask once
              whether Grabmux may show them.{' '}
            </p>
          </>
        ),
      },
      {
        heading: 'On a phone',
        needs: 'noticeSteps',
        content: (
          <p>
            During a download, the notification shows the picture, the percentage and the time left.{' '}
            <Press>Cancel</Press> is there, for a queue also <Press>Pause</Press>, and for a
            recording <Press>Stop and save</Press>. After it, <Press>Watch</Press> and{' '}
            <Press>Share</Press> are there, or <Press>Try again</Press> if that can help.
          </p>
        ),
      },
      {
        heading: 'In the status bar',
        needs: 'statusBar',
        content: (
          <p>
            Newer phones with Android 16 also show the percentage at the top of the screen and on
            the lock screen. It is there for a download that you just started, not for a queue.
            Switch it off with <Press>Progress in the status bar</Press>, in the same place.
          </p>
        ),
      },
      {
        heading: 'In the taskbar of a PC',
        content: (
          <p>
            The button of Grabmux there shows how far a download is.
            <If has="look" on="windows">
              {' '}
              It is red after a failure until you open Grabmux, and yellow while a queue is paused.
            </If>
          </p>
        ),
      },
      {
        heading: 'Sounds',
        needs: 'sounds',
        content: (
          <p>
            One sound says that something was saved, another one that Grabmux needs you. Neither is
            heard on Do not disturb, in a call, or while you watch a video in Grabmux.{' '}
            <Press>Sounds</Press> is near Notifications, with a button to hear each one.
          </p>
        ),
      },
    ],
    related: ['choose-your-sound', 'keep-running', 'save-several-videos', '/docs/messages'],
    written: '2026-12-30',
  },
  {
    id: 'choose-your-sound',
    group: 'downloading',
    name: 'Choose your notification sound',
    short: 'Your own sound',
    title: 'Choose the notification sound of Grabmux',
    description:
      'Pick the sound that Grabmux plays when a video is saved or needs you, from a list in Settings, or use the sound of your own phone or PC.',
    lead: 'Pick the sound that you like from a list. It works the same way on a phone and on a PC.',
    functions: ['chooseSound'],
    words:
      'notification sound tone ringtone change pick default list own system alert saved finished',
    sections: [
      {
        heading: 'Choose one',
        content: (
          <Steps>
            <li>
              Open Settings and press <Press>Notification sound</Press>. It shows the name of the
              sound that you have now.
            </li>
            <li>Press a name in the list. You hear it, and it is chosen.</li>
          </Steps>
        ),
      },
      {
        heading: 'What is in the list',
        content: (
          <Bullets>
            <li>
              Each choice is a pair that belongs together: one sound for a saved video, and one for
              when Grabmux needs you.
            </li>
            <li>The first one is the sound that Grabmux has from the start.</li>
            <li>The last one is the notification sound of your own device.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>The next notification has the new sound, also while Grabmux is closed.</li>
            <li>An update keeps your choice, and so does a move to a new device.</li>
            <li>
              If you chose another sound in the settings of Android, Grabmux keeps it until you
              press one here.
            </li>
            <li>
              Nothing is heard on Do not disturb or on a muted device. The list then says why you
              hear nothing.
            </li>
          </Bullets>
        ),
      },
    ],
    related: ['notifications-and-sounds', 'move-to-a-new-device', 'keep-running'],
    written: '2026-12-31',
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
            <p>
              Downloads then wait. <Press>Download this one now</Press> allows a single video. The
              hotspot of another phone can count as mobile data too.
            </p>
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
        heading: 'Why it is slow',
        needs: 'speed',
        content: (
          <p>
            Most sites decide themselves how fast they send. Sites like Twitch send a video in many
            small pieces, and Grabmux loads up to 4 of them at once. The switch for it is{' '}
            <To name="pieces" />. With a speed limit, it loads one at a time.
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
