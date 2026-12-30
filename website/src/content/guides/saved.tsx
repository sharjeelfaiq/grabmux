import { If, Know, Only, Press, Table, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { hasOn } from '@/lib/site'

const written = '2026-12-27'
/** The guides that came with the functions of the next version. */
const writtenLater = '2026-12-31'
const isNew = hasOn('windows', 'look') || hasOn('android', 'look')

/** The same as the lists in the apps, see shared/src/ui/watch/watch-ways.ts. */
const TOUCHES = [
  ['Pause and play', 'Tap the picture', 'Click, or Space'],
  ['Next or the one before', 'Swipe up or down', 'Mouse wheel, ↓ and ↑'],
  ['Back or forward', 'Tap twice on the left or right, 10 seconds', '← and →, 5 seconds'],
  ['Go to another place', 'Drag the line at the bottom', 'Drag the line at the bottom'],
  ['Twice as fast', 'Hold the left or right side', 'Hold the left or right side'],
  ['Fill the screen', 'Two fingers apart', 'In Options'],
  ['Whole screen', 'It always is', 'Double click, or F'],
  ['Options', 'Hold the middle', 'Right click'],
  ['Sound off', 'The loudspeaker', 'M'],
  ['Subtitles', 'In Options', 'C'],
  ['Mark a favourite', 'The heart', 'H'],
  ['Close', 'Back', 'Esc'],
]

/** Three dots below a saved video. */
const MENU = [
  ['Copy link', 'Copies the address of the video'],
  ['Download again', 'Opens it again, for example for another quality. The first file stays'],
  ['Remove from list', 'Takes it out of the list. The file stays'],
]

const CHOOSING = [
  ['Begin', 'Hold a picture', 'Click a picture with Ctrl'],
  ['Add or take out one', 'Tap it', 'Click it'],
  ['Add many', 'Hold and drag over them', 'Click the last one with Shift'],
  ['Add all', 'All in the dark line', 'Ctrl+A'],
  ['End it', 'Cancel, or Back', 'Esc'],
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
    functions: ['save', 'swipe'],
    words:
      'where file folder location path downloads gallery change folder history find search delete missing moved sd card undo copy link download again scroll month',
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
            <li>
              The search finds it by words of its title. You can also see the largest first, or only
              one site.
              <Only of="lists" />
            </li>
            <li>The words above the videos show only one kind, like Videos or Sound.</li>
            <If has="look">
              <li>
                In a long list on a phone, drag the handle at the right edge. It shows the month.
              </li>
            </If>
            <If has="swipe">
              <li>On a phone, a swipe to the side goes to the page beside it, like Downloading.</li>
            </If>
          </Bullets>
        ),
      },
      {
        heading: 'What its menu can do',
        content: (
          <>
            <p>
              Press the three dots below the video.
              <If has="look"> On a PC, a right click opens the same menu.</If>
            </p>
            <Table
              name="The menu of a saved video"
              head={['', 'What it does']}
              rows={MENU.map(([name, does]) => [<Press key={name}>{name!}</Press>, does])}
            />
          </>
        ),
      },
      {
        heading: 'Remove or delete',
        content: (
          <>
            <p>
              <Press>Remove from list</Press> and <Press>Clear history</Press> never touch a file.
              For some seconds, <Press>Undo</Press> brings the list back.
              <If has="lists">
                {' '}
                <Press>Delete file</Press> deletes it, after a question.
                <Only of="lists" />
              </If>
            </p>
            <If has="lists">
              <p>
                On a PC the file goes to the Recycle Bin.
                <If has="lists" on="android">
                  {' '}
                  Android deletes it for good.
                </If>
              </p>
            </If>
          </>
        ),
      },
    ],
    related: ['names-and-folders', 'watch', 'choose-several-videos', 'search-what-is-said'],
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
        Press the picture of a saved video. It plays in Grabmux, and a swipe or a key leads to the
        next one.
        <Only of="watch" />
      </>
    ),
    functions: ['watch', 'subtitlesWhileWatching', 'goOnWatching'],
    words:
      'play player watch full screen swipe keys shortcuts speed repeat next subtitles favourite favorite resume double tap pinch zoom fill gestures photo',
    sections: [
      {
        heading: 'Touches and keys',
        content: (
          <>
            <Table name="Touches and keys" head={['', 'On a phone', 'On a PC']} rows={TOUCHES} />
            <p>
              On a phone, each further tap goes 10 seconds more. Title and buttons fade out while
              the video plays. A pause brings them back.
            </p>
          </>
        ),
      },
      {
        heading: 'Options',
        content: (
          <Bullets>
            <li>
              The speed, and what comes after the video. At first it is repeated. It can also stop,
              or go on with the next one.
            </li>
            <li>
              <Press>Fill the screen</Press> cuts off the edges, so that no black bars are left.
            </li>
            <li>
              <Press>Only the video</Press> hides all buttons. Hold the middle, or right click, to
              bring them back.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'Subtitles',
        needs: 'subtitlesWhileWatching',
        content: (
          <p>
            If you <TextLink href="/docs/subtitles">saved subtitles</TextLink> with the video,{' '}
            <Press>Options</Press> shows their languages and three sizes. They are off at first.
            Your choice also counts for the next videos.
          </p>
        ),
      },
      {
        heading: 'Go on where you stopped',
        needs: 'goOnWatching',
        content: (
          <p>
            A video of 10 minutes or more goes on where you stopped. A thin line on its picture
            shows how far you were. <Press>From the beginning</Press> starts it over, and{' '}
            <Press>Forget the place</Press> in its menu removes the line. The place stays on your
            device.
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
      'music player audio background sleep timer podcast headphones lock screen speed shuffle mixed play sound only next song favourite',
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
        heading: 'The line at the bottom',
        content: (
          <Bullets>
            <li>Press it for the large view. On a phone you can also pull it up.</li>
            <li>
              On a phone, swipe it to the left for the next one, or to the right for the one before.
            </li>
            <li>The large view goes 15 seconds back or on, and has the speed and the order.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>The lock screen, headphones and media keys control it.</li>
            <li>
              <Press>Stop playing</Press> ends it after 15, 30 or 60 minutes, or after this one.
            </li>
            <li>On a phone, it pauses for a call, and when you pull out the headphones.</li>
            <li>
              A recording of 10 minutes or more goes on where you stopped. Nothing else about what
              you hear is kept.
            </li>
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
              <Press>Edit</Press> renames it, moves it, or puts many videos in. You can also{' '}
              <TextLink href="/docs/choose-several-videos">choose several videos</TextLink> first.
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
            Press the heart on a video, a photo or a sound that you play, or choose{' '}
            <Press>Add to favourites</Press> in its menu. The collection <Press>Favourites</Press>{' '}
            then stands first above your saved videos. Another press takes the heart away and
            deletes nothing.
          </p>
        ),
      },
    ],
    related: ['choose-several-videos', 'watch', 'follow-a-channel'],
    written,
  },
  {
    id: 'choose-several-videos',
    group: 'saved',
    name: 'Choose several saved videos at once',
    short: 'Choose several',
    title: 'Share, sort, send or delete several saved videos',
    description:
      'Choose many saved videos in one go, by holding and dragging on a phone or with Ctrl and Shift on a PC, and do the same with all of them.',
    lead: (
      <>
        Hold a picture on a phone, or click it with Ctrl on a PC. A tick shows what is chosen.
        <Only of="several" />
      </>
    ),
    functions: ['several'],
    words:
      'select multiple many bulk batch mark tick all delete share move drag ctrl shift gallery',
    sections: [
      {
        heading: 'Choose them',
        content: (
          <>
            <Table name="How to choose" head={['', 'On a phone', 'On a PC']} rows={CHOOSING} />
            <p>
              <Press>Select</Press> in the menu of a video begins it too.
            </p>
          </>
        ),
      },
      {
        heading: 'Do something with all of them',
        content: (
          <>
            <p>A dark line says how many there are and how large they are together. It has:</p>
            <Bullets>
              <li>
                <Press>Share</Press> on a phone, or <Press>Show in folder</Press> on a PC.
              </li>
              <li>
                <Press>Collections</Press>, and sending to your other device.
              </li>
              <li>
                <Press>Remove from list</Press>, which keeps the files.
              </li>
              <li>
                <Press>Delete files</Press>, which asks once and says how many.
              </li>
            </Bullets>
            <p>What finds no room there is behind the three dots.</p>
          </>
        ),
      },
      {
        heading: 'Take them into another program',
        content: (
          <p>
            On a PC, drag one of the chosen pictures into a folder or a mail. All chosen files go
            along.
          </p>
        ),
      },
    ],
    related: ['collections', 'send-between-phone-and-pc', 'find-your-files'],
    written: writtenLater,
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
    functions: ['readText'],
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
              <li>Choose another language, if there are several.</li>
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
        heading: 'Without the internet',
        needs: 'searchText',
        content: (
          <p>
            Grabmux keeps the text of a saved video, so you can read it at any time. You can also{' '}
            <TextLink href="/docs/search-what-is-said">
              search the texts of all your videos
            </TextLink>
            .
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>
              A video without subtitles has no text. Automatic captions come from speech
              recognition, so they can have mistakes. The text stays on your device.
            </p>
          </Know>
        ),
      },
    ],
    related: ['search-what-is-said', 'subtitles', 'what-an-ai-app-can-do'],
    written,
  },
  {
    id: 'search-what-is-said',
    group: 'saved',
    name: 'Search what is said in your videos',
    short: 'Search what is said',
    title: 'Search what is said in all your saved videos',
    description:
      'You remember a sentence, but not the video? Type its words in Grabmux, and it plays your saved video a few seconds before that place.',
    lead: (
      <>
        Type words that you remember. Grabmux finds the place in your saved videos that have
        subtitles.
        <Only of="searchText" />
      </>
    ),
    functions: ['searchText', 'searchByPicture', 'searchByMeaning'],
    words:
      'find sentence quote spoken words transcript captions subtitles inside videos lecture recipe moment place full text offline scene picture meaning',
    sections: [
      {
        heading: 'Search',
        content: (
          <Steps>
            <li>
              Type the words in the field at the top. On a phone, press <Press>Search</Press> first.
            </li>
            <li>
              Look below <Press>In the text</Press>. Each place shows its time and the sentence.
            </li>
            <li>Press a sentence. The video plays from 3 seconds before it.</li>
          </Steps>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>Words in quotation marks have to stand exactly like that.</li>
            <li>It shows up to 20 videos, with the first 3 places of each.</li>
            <li>A video without subtitles is found only by its title.</li>
            <li>The search works without the internet, and nothing leaves your device.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Which videos have their text',
        content: (
          <>
            <p>
              New videos get it when you save them. For older ones, open <Press>Settings</Press>,{' '}
              <Press>Saving</Press>, <Press>Text of saved videos</Press>, and add their texts there.
            </p>
            <p>
              For a text, Grabmux often has to ask the site once more. You can switch that off in
              the same place, and delete the texts.
            </p>
          </>
        ),
      },
      {
        heading: 'Search by what can be seen',
        needs: 'searchByPicture',
        content: (
          <p>
            Describe what you saw, like a red car in the snow. <Press>In the picture</Press> shows
            the moments that fit. It needs an extra download, which you choose yourself. All of it
            happens on your device.
          </p>
        ),
      },
      {
        heading: 'Search by what was meant',
        needs: 'searchByMeaning',
        content: (
          <p>
            Below the exact words, you also see places that say the same in other words. They are
            marked. This needs an extra download too.
          </p>
        ),
      },
    ],
    related: ['read-the-text', 'subtitles', 'find-your-files'],
    written: writtenLater,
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
              On the PC, open the menu of a saved video, choose <Press>Send to phone</Press>, and
              then press the large button. A code appears.
            </li>
            <li>
              Point the camera of your phone at the code, open the link and press{' '}
              <Press>Connect</Press>.
            </li>
            <li>
              Both devices show six digits. If they are the same, press <Press>Yes, the same</Press>{' '}
              on both.
            </li>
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
            <li>
              Up to 100 videos, photos and sounds go together. Keep Grabmux open on both. After a
              lost connection it goes on.
            </li>
            <li>
              With nothing chosen, <Press>Only receive</Press> waits for the other device.
            </li>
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
    related: ['send-to-another-phone', 'move-to-a-new-device', 'choose-several-videos'],
    written,
  },
  {
    id: 'send-to-another-phone',
    group: 'saved',
    name: 'Send videos to another phone',
    short: 'Send phone to phone',
    title: 'Send saved videos from one phone to another',
    description:
      'Send videos, photos and sounds from one Android phone to another, straight from phone to phone, without the internet, a cable or an account.',
    lead: 'They go straight from phone to phone, also without the internet. Both phones need Grabmux.',
    functions: ['sendToPhone', 'sendAnyFile'],
    words:
      'transfer share nearby quick share wifi direct offline android friend receive gallery camera photos music files',
    sections: [
      {
        heading: 'Send them',
        content: (
          <Steps>
            <li>
              Under <Press>Saved</Press>, choose what you want to send, and then{' '}
              <Press>Send to phone</Press>.
            </li>
            <li>
              On the other phone, choose <Press>Receive</Press>.
            </li>
            <li>One phone shows a code. Point the camera of the other one at it.</li>
            <li>The other phone shows names and sizes. Say yes, and all is saved there.</li>
          </Steps>
        ),
      },
      {
        heading: 'Photos and music of your own',
        needs: 'sendAnyFile',
        content: (
          <>
            <p>
              <Press>From this phone</Press> sends photos, videos and sounds that Grabmux did not
              save. It sees only what you pick. This way also works to a PC.
            </p>
            <p>
              A photo can hold the place where it was taken. Grabmux says so before it sends, and
              you can leave the place out.
            </p>
          </>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>
              Android asks for a permission the first time, because the phones make a Wi-Fi link of
              their own. Without it, use the same Wi-Fi.
            </li>
            <li>After a break it goes on. No file on the other phone is replaced.</li>
            <li>A phone can be found only while this page is open.</li>
            <li>Send only what you may share.</li>
          </Bullets>
        ),
      },
    ],
    related: ['send-between-phone-and-pc', 'choose-several-videos', 'find-your-files'],
    written: writtenLater,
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
    words:
      'whatsapp share send chat status too large 90 seconds split business cut format not supported desktop',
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
              first file stays as it is. Not every site has such a version.
            </p>
            <p>
              On a PC, <Press>Copy for WhatsApp</Press> copies the file, and you paste it into a
              chat.
            </p>
          </>
        ),
      },
      {
        heading: 'For your status',
        content: (
          <p>
            <Press>For status</Press> cuts a longer video into numbered pieces of at most 90
            seconds, or takes one part that you choose. Afterwards, you can delete all pieces with
            one press.
          </p>
        ),
      },
      {
        heading: 'Before you save',
        content: (
          <p>
            The preset <Press>For WhatsApp</Press> saves a video in a size and type that WhatsApp
            takes. It also works for whole lists.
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
        One file holds the list of your videos, your settings and your presets
        <If has="collections">, and also your collections and favourites</If>.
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
              Nothing in the list there is deleted.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Take the texts along',
        needs: 'searchText',
        content: (
          <p>
            Tick the line about the texts before you save the copy. Then you can{' '}
            <TextLink href="/docs/search-what-is-said">search what is said</TextLink> on the new
            device too.
          </p>
        ),
      },
      {
        heading: 'What is not in it',
        content: (
          <>
            <p>
              The videos themselves, sign-ins and logs. Copy the videos into the save folder of the
              new device, and Grabmux finds them.
              <If has="goOnWatching"> The places where you stopped are not in it either.</If>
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
