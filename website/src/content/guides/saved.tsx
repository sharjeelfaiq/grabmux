import { If, Know, Only, Press, Table, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { has, hasOn } from '@/lib/site'

const written = '2026-12-27'
const isNew = hasOn('windows', 'look') || hasOn('android', 'look')

const TOUCHES = [
  ['Next or the one before', 'Swipe up or down', '↓ and ↑'],
  ['Pause', 'Tap the picture', 'Space'],
  ...(has('swipe')
    ? [['Back or forward', 'Tap twice on the left or right', '← and →, 5 seconds']]
    : [['Back or forward', 'Drag the line at the bottom', '← and →, 5 seconds']]),
  ['Sound off', 'The loudspeaker', 'M'],
  ...(has('favourites') ? [['Mark a favourite', 'The heart', 'H']] : []),
  ['Close', 'Back', 'Esc'],
]

export const SAVED: Guide[] = [
  {
    id: 'find-your-files',
    group: 'saved',
    name: 'Where is the saved file?',
    short: 'Find your files',
    title: 'Where Grabmux saves your videos, and how to change it',
    description:
      'On a PC, your videos go to Downloads, on a phone to the folder Grabmux there. How to choose another folder, find an old video, or delete a file.',
    lead: 'In your Downloads folder, on a phone in the folder Grabmux there.',
    functions: ['save'],
    words:
      'where file folder location path downloads gallery change folder history find search delete missing moved sd card',
    sections: [
      {
        heading: 'Open its folder',
        content: (
          <p>
            Under <Press>Saved</Press>, open the menu of the video and choose{' '}
            <Press>Show in folder</Press>.
          </p>
        ),
      },
      {
        heading: 'Choose another folder',
        content: (
          <p>
            Press the folder beside <Press>Goes to</Press>, below the Download button. It counts
            from then on. <Press>Use Downloads</Press> brings the first one back.
          </p>
        ),
      },
      {
        heading: 'Find an old video',
        content: (
          <Bullets>
            <li>The search finds it by words of its title.</li>
            <If has="lists">
              <li>The words above the videos show only one kind, like Sound or Not saved.</li>
              <li>They can also stand with the largest first, or only from one site.</li>
            </If>
          </Bullets>
        ),
      },
      {
        heading: 'Remove or delete',
        content: (
          <>
            <p>
              <Press>Remove from list</Press> and <Press>Clear history</Press> never touch a file.
              <If has="lists">
                {' '}
                <Press>Delete file</Press> does, after a question.
              </If>
            </p>
            <If has="lists">
              <p>On a PC the file goes to the Recycle Bin. Android deletes it for good.</p>
            </If>
          </>
        ),
      },
    ],
    related: ['names-and-folders', 'watch', 'collections', '/help/file-too-large'],
    written,
  },
  {
    id: 'watch',
    group: 'saved',
    name: 'Watch saved videos',
    title: 'Watch your saved videos one after another in Grabmux',
    description:
      'Press the picture of a saved video to watch it in Grabmux, and go on to the next one. The touches for a phone and the keys for a PC.',
    lead: (
      <>
        Press the picture of a saved video. It plays in Grabmux, and the next one follows it.
        <Only of="watch" />
      </>
    ),
    functions: ['watch', 'favourites', 'subtitlesWhileWatching', 'goOnWatching', 'swipe'],
    words:
      'play player watch full screen swipe keys shortcuts speed repeat next subtitles favourite favorite resume',
    sections: [
      {
        heading: 'Touches and keys',
        content: (
          <Table name="Touches and keys" head={['', 'On a phone', 'On a PC']} rows={TOUCHES} />
        ),
      },
      {
        heading: 'Options',
        content: (
          <p>
            <Press>Options</Press> has the speed, what comes after the video, and{' '}
            <Press>Only the video</Press>, which hides all buttons.
          </p>
        ),
      },
      {
        heading: 'Subtitles',
        needs: 'subtitlesWhileWatching',
        content: (
          <p>
            If you <TextLink href="/docs/subtitles">saved subtitles</TextLink> with the video,{' '}
            <Press>Options</Press> shows their languages. They are off at first.
          </p>
        ),
      },
      {
        heading: 'Go on where you stopped',
        needs: 'goOnWatching',
        content: (
          <p>
            A video of 10 minutes or more goes on where you stopped. A thin line on its picture
            shows how far you were. This stays on your device.
          </p>
        ),
      },
    ],
    related: ['listen', 'collections', 'read-the-text'],
    written,
  },
  {
    id: 'listen',
    group: 'saved',
    name: 'Listen with the screen off',
    short: 'Listen',
    title: 'Listen to saved music and talks with the screen off',
    description:
      'Play saved sound in Grabmux while the screen is off or another app is open, change the speed, and let it stop by itself after a while.',
    lead: (
      <>
        Press a saved sound to play it. It goes on in other apps and with the screen off.
        <Only of="listen" />
      </>
    ),
    functions: ['listen'],
    words:
      'music player audio background sleep timer podcast headphones lock screen speed shuffle mixed play sound only',
    sections: [
      {
        heading: 'Listen to a video',
        content: (
          <>
            <p>
              Open the menu of a saved video and choose <Press>Listen only</Press>. You hear it
              without the picture.
            </p>
            <Shot
              app="phone"
              screen="listen"
              alt="Grabmux on a phone while it plays only the sound of a saved video, with the speed and a time to stop"
            >
              A press on the line at the bottom opens this large view.
            </Shot>
          </>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>The lock screen, headphones and media keys control it.</li>
            <li>It can stop after 15, 30 or 60 minutes, or when this one ends.</li>
            <li>A recording of 10 minutes or more goes on where you stopped.</li>
            <li>What you hear is not recorded anywhere.</li>
          </Bullets>
        ),
      },
    ],
    related: ['only-the-sound', 'watch', 'collections'],
    written,
  },
  {
    id: 'collections',
    group: 'saved',
    name: 'Sort videos into collections',
    short: 'Collections',
    title: 'Sort your saved videos into collections',
    description:
      'A collection is a list with a name in Grabmux, like Recipes or Lessons. Make one, put videos into it, and watch or search only these.',
    lead: (
      <>
        A collection is a list with a name, like Recipes. The files stay where they are.
        <Only of="collections" />
      </>
    ),
    functions: ['collections', 'favourites'],
    words: 'sort organize folder playlist album tag category group favourites favorites like heart',
    sections: [
      {
        heading: 'Make one',
        content: (
          <Steps>
            <li>
              Open the menu of a saved video and choose <Press>Collections</Press>.
            </li>
            <li>Type a name for a new collection, or tick one that you have.</li>
          </Steps>
        ),
      },
      {
        heading: 'Use it',
        content: (
          <Bullets>
            <li>The names stand above your saved videos. A press shows only that one.</li>
            <li>The search and the player then stay in it too.</li>
            <li>
              <Press>Edit</Press> renames it, moves it, or puts many videos in at once.
            </li>
            <li>A video can be in several. Removing a collection deletes no file.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Favourites',
        needs: 'favourites',
        content: (
          <p>
            Press the heart on a video, a photo or a sound that you play. The collection{' '}
            <Press>Favourites</Press> then stands first above your saved videos. Another press takes
            the heart away and deletes nothing.
          </p>
        ),
      },
    ],
    related: ['watch', 'follow-a-channel', 'find-your-files'],
    written,
  },
  {
    id: 'read-the-text',
    group: 'saved',
    name: 'Read what is said in a video',
    short: 'Read the text',
    title: 'Read, search and copy what is said in a video',
    description:
      'Grabmux shows the text of a video from its subtitles, before or after you save it. Search it, copy it, or jump to the place in the video.',
    lead: (
      <>
        For videos with subtitles or automatic captions, also before you save them.
        <Only of="readText" />
      </>
    ),
    functions: ['readText', 'searchText'],
    words:
      'transcript text captions read copy quote search inside spoken words lecture notes summary',
    sections: [
      {
        heading: 'Open the text',
        content: (
          <>
            <Steps>
              <li>
                Open the menu of a saved video and choose <Press>Read the text</Press>. For a new
                video, the same button is below its picture.
              </li>
              <li>Type a word to see only the places with it.</li>
              <li>Press a time to watch the saved video from there.</li>
            </Steps>
            <Shot
              app="phone"
              screen="text"
              alt="The text of a video in Grabmux on a phone, in paragraphs with their times"
            >
              A press on a time plays the video from there.
            </Shot>
            <p>
              <Press>Copy text</Press> and <Press>Save as text file</Press> take what is shown.
            </p>
          </>
        ),
      },
      {
        heading: 'Find a sentence in all your videos',
        needs: 'searchText',
        content: (
          <p>
            The search of Grabmux also looks into the texts of your saved videos. A press on a place
            plays the video from a few seconds before it.
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>
              Automatic captions come from speech recognition, so they can have mistakes. The text
              stays on your device.
            </p>
          </Know>
        ),
      },
    ],
    related: ['subtitles', 'save-from-a-terminal', 'what-an-ai-app-can-do'],
    written,
  },
  {
    id: 'send-between-phone-and-pc',
    group: 'saved',
    name: 'Send videos between phone and PC',
    short: 'Send to phone or PC',
    title: 'Send saved videos between your phone and your PC',
    description:
      'Send saved videos from your PC to your phone or back, straight through your home network, without a cable, a cloud or an account.',
    lead: (
      <>
        They go straight from one device to the other in your home network, encrypted and without a
        cloud.
        <Only of="send" />
      </>
    ),
    functions: ['send'],
    words: 'transfer share wifi pair qr code cable usb airdrop computer copy move devices receive',
    sections: [
      {
        heading: 'The first time',
        content: (
          <Steps>
            <li>
              On the PC, open the menu of a saved video and choose <Press>Send to phone</Press>.
            </li>
            <li>Point the camera of your phone at the code, and open the link.</li>
            <li>Both devices show the same six digits. Say on both that they are the same.</li>
            <li>The other device shows what comes. Say yes, and it is saved there.</li>
          </Steps>
        ),
      },
      {
        heading: 'After that',
        content: (
          <Bullets>
            <li>
              Choose <Press>Send to PC</Press> on the phone or <Press>Send to phone</Press> on the
              PC. They find each other without the code while both are open.
            </li>
            <li>Up to 100 videos go together. After a lost connection it goes on.</li>
            <li>
              Known devices are in <Press>Settings</Press>, <Press>Paired devices</Press>, where you
              can also remove them.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'If they do not find each other',
        content: (
          <Bullets>
            <li>
              Both have to be in the same home network. Guest networks often keep devices apart.
            </li>
            <li>If Windows asks about its firewall, allow Grabmux in private networks.</li>
          </Bullets>
        ),
      },
    ],
    related: ['pc-and-phone', 'move-to-a-new-device', 'find-your-files'],
    written,
  },
  {
    id: 'send-in-whatsapp',
    group: 'saved',
    name: 'Send a video in WhatsApp',
    short: 'Send in WhatsApp',
    title: 'Send a saved video in WhatsApp or cut it for a status',
    description:
      'WhatsApp refuses many videos because of their size, type or length. Grabmux finds a version that fits, or cuts a long one for your status.',
    lead: 'WhatsApp refuses some videos because of their type or size. Grabmux gives you one that fits.',
    functions: ['sendInWhatsApp'],
    words: 'whatsapp share send chat status too large 90 seconds split business cut',
    sections: [
      {
        heading: 'Send it',
        content: (
          <>
            <p>
              Open the menu of a saved video and choose <Press>Send in WhatsApp</Press>. If the file
              fits, WhatsApp opens, and you choose the person.
            </p>
            <p>
              If it does not fit, Grabmux says why and offers to save a version that does. Your
              first file stays as it is.
            </p>
          </>
        ),
      },
      {
        heading: 'For your status',
        content: (
          <p>
            <Press>For status</Press> cuts a longer video into numbered pieces of at most 90
            seconds, or takes one part that you choose.
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>Send only what you may share. Grabmux does not belong to WhatsApp.</p>
          </Know>
        ),
      },
    ],
    related: ['keep-a-file-small', 'part-of-a-video', 'whatsapp-statuses'],
    written,
  },
  {
    id: 'move-to-a-new-device',
    group: 'saved',
    name: 'Move to a new PC or phone',
    short: 'Move to a new device',
    title: 'Take your list and settings to a new PC or phone',
    description:
      'Save the list of your videos, your settings and your presets in one file, and open it on a new PC or phone, also from Windows to Android.',
    lead: (
      <>
        One file holds the list of your videos, your settings and your presets.
        <Only of="backup" />
      </>
    ),
    functions: ['backup'],
    words:
      'backup restore export import copy new computer transfer settings history migrate reinstall',
    sections: [
      {
        heading: 'Take it along',
        content: (
          <Steps>
            <li>
              On the old device, open <To name="backup" /> and press <Press>Save a copy</Press>.
            </li>
            <li>Bring the file to the new device.</li>
            <li>
              There, press <Press>Open a copy</Press> in the same place, and choose what to add.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'What is not in it',
        content: (
          <>
            <p>
              The videos themselves, sign-ins and logs. Copy the videos into the save folder of the
              new device, and Grabmux finds them.
            </p>
            {isNew && (
              <p>
                For a few videos,{' '}
                <TextLink href="/docs/send-between-phone-and-pc">sending them</TextLink> is easier.
              </p>
            )}
            <p>Whoever has the file can read what you saved, so keep it safe.</p>
          </>
        ),
      },
    ],
    related: ['send-between-phone-and-pc', 'find-your-files', 'install-on-android'],
    written,
  },
]
