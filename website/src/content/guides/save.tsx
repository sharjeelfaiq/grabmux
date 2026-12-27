import { MOST_A_DAY, MOST_GB_A_DAY } from '@app/follow'
import { MAX_PLANNED } from '@app/planned'
import { FileTypes } from '@/components/file-types'
import { If, Know, On, Only, Permission, Press, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { hasOn, onlyOn } from '@/lib/site'

const written = '2026-12-28'
const isNew = hasOn('windows', 'look') || hasOn('android', 'look')

export const SAVE: Guide[] = [
  {
    id: 'quality-and-format',
    group: 'save',
    name: 'Choose quality and format',
    short: 'Quality and format',
    title: 'Choose the quality and file type of a video in Grabmux',
    description:
      'Best quality, a smaller resolution or a file that plays anywhere: what each choice in Grabmux gives you, and whether MP4 or MKV makes a difference.',
    lead: 'The best quality is chosen on a PC, and “Plays anywhere” on a phone. Change it only if you want a smaller file or another kind.',
    functions: ['quality', 'moreTypes'],
    words:
      'mp4 mkv webm mov 4k 1080p 720p 8k resolution hdr codec h264 av1 vp9 best low size default',
    sections: [
      {
        heading: 'Choose a quality',
        content: (
          <>
            <Bullets>
              <li>
                <b>Best</b> takes the best picture and sound that the site offers for the video.
              </li>
              <li>
                <b>A lower resolution</b> makes a smaller file, for example with 1080p or 720p.
              </li>
              <li>
                <b>Plays anywhere</b> makes an MP4 that most players can open, usually up to 1080p.
              </li>
              <li>
                <b>Audio only</b> saves{' '}
                <TextLink href="/docs/only-the-sound">just the sound</TextLink>.
              </li>
            </Bullets>
            <Shot
              app="pc"
              screen="video"
              mark="qualities"
              alt="The panel of a video in Grabmux on a PC, with its picture and its qualities with their sizes"
            >
              The panel of a video. You see only the qualities that this video really has.
            </Shot>
          </>
        ),
      },
      {
        heading: 'MP4 or MKV',
        content: (
          <>
            <FileTypes />
            <p>
              MP4 and MKV hold the same picture and sound. If your player cannot open the file,
              changing between them seldom helps. Choose “Plays anywhere” instead.
            </p>
            <p>
              For one video, open <To name="fileType" />. Your usual quality is in{' '}
              <To name="usualQuality" />.
            </p>
          </>
        ),
      },
      {
        heading: 'For people who know codecs',
        needs: 'moreTypes',
        content: (
          <p>
            <Press>Type of the picture</Press> prefers H.264, H.265, VP9 or AV1, and{' '}
            <Press>Show all versions</Press> lists every version with its frame rate and size.
            <Only of="moreTypes" />
          </p>
        ),
      },
    ],
    related: ['only-the-sound', 'keep-a-file-small', 'save-your-choices'],
    written,
  },
  {
    id: 'only-the-sound',
    group: 'save',
    name: 'Save only the sound',
    title: 'Save only the sound of a video, as MP3 or without converting',
    description:
      'Save music, a talk or a podcast without the picture in Grabmux. When the original format is best, when to take MP3, and how to correct the artist.',
    lead: 'Choose Audio only. The original format is the best one, and MP3 plays almost everywhere.',
    functions: ['quality', 'mp3', 'song'],
    words:
      'mp3 m4a opus flac wav audio music song podcast convert extract artist album cover soundcloud bandcamp mixcloud',
    sections: [
      {
        heading: 'Save the sound',
        content: (
          <>
            <Steps>
              <li>
                Paste the link and choose <Press>Audio only</Press> in place of Video.
              </li>
              <li>
                Under <Press>Sound format</Press>, choose the original, M4A or MP3.
              </li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <Permission />
          </>
        ),
      },
      {
        heading: 'Which format',
        content: (
          <Bullets>
            <li>
              <b>Original</b> is what the site sends. Nothing is lost.
            </li>
            <li>
              <b>M4A</b> is also not converted, and more players know it.
            </li>
            <li>
              <b>MP3</b> is converted, so it loses a little. Take it for an old player or a car
              radio.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'Correct the title and artist',
        needs: 'song',
        content: (
          <p>
            If the site knows the artist and album of a song, Grabmux writes them into the file. To
            correct them first, open <To name="song" />.<Only of="song" />
          </p>
        ),
      },
    ],
    related: ['quality-and-format', 'save-your-choices', 'listen'],
    written,
  },
  {
    id: 'playlists-and-channels',
    group: 'save',
    name: 'Save a playlist or a channel',
    short: 'Playlists and channels',
    title: 'Save a playlist or a whole channel with Grabmux',
    description:
      'Paste the link of a playlist, channel or profile, tick the videos you want, and Grabmux saves them one after another in a folder of their own.',
    lead: (
      <>
        Paste the link of the playlist, channel or profile, and tick the videos you want.
        <Only of="lists" />
      </>
    ),
    functions: ['lists'],
    words:
      'playlist channel profile all videos bulk batch album list many whole course series folder filter date',
    sections: [
      {
        heading: 'Choose the videos',
        content: (
          <>
            <Steps>
              <li>
                Copy the link of the list and press <Press>Paste</Press>.
              </li>
              <li>
                Tick the videos you want. <Press>Filter and order</Press> finds them by date, length
                or words in the title.
              </li>
              <li>Choose one quality for all of them.</li>
              <li>
                Press <Press>Download</Press>, or <To name="later" /> to put them behind the others.
              </li>
            </Steps>
            <Permission />
          </>
        ),
      },
      {
        heading: 'What happens then',
        content: (
          <Bullets>
            <li>The videos get a folder of their own.</li>
            <li>Grabmux marks what you saved before, so you do not save it twice.</li>
            <li>One video that fails does not stop the others.</li>
            <li>After a restart, the list goes on where it was.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Long lists',
        content: (
          <p>
            A long list means many requests to YouTube, and that can lead to its{' '}
            <TextLink href="/help/bot-check">bot check</TextLink>. The queue then stops and keeps
            the videos that are left.
          </p>
        ),
      },
    ],
    related: ['follow-a-channel', 'save-several-videos', 'names-and-folders'],
    written,
  },
  {
    id: 'follow-a-channel',
    group: 'save',
    name: 'Get the new videos of a channel',
    short: 'Follow a channel',
    title: 'Follow a channel or playlist and get only its new videos',
    description:
      'Follow a channel, playlist or profile in Grabmux, look for its new videos when you like, or let Grabmux save them by itself once a day or week.',
    lead: (
      <>
        Follow the channel, playlist or profile, and Grabmux finds only what is new.
        <Only of="follow" />
      </>
    ),
    functions: ['follow', 'followAlone'],
    words:
      'subscribe auto download automatic new videos keep list watch schedule daily weekly archive',
    sections: [
      {
        heading: 'Follow it',
        content: (
          <Steps>
            <li>Paste the link of the channel, playlist or profile.</li>
            <li>
              Press <To name="follow" />.
            </li>
            <li>
              Later, open <To name="following" /> and press <Press>Look for new videos</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Save new videos by itself',
        needs: 'followAlone',
        content: (
          <>
            <p>
              Choose <Press>Once a day</Press> or <Press>Once a week</Press> and a time, and press{' '}
              <Press>Follow</Press>. At first, <Press>Only when I ask</Press> is chosen, so nothing
              is saved without your word.
            </p>
            <Bullets>
              <li>What the channel has already does not count as new.</li>
              <li>
                It saves at most {MOST_A_DAY} videos or {MOST_GB_A_DAY} GB a day, so it does not
                fill your drive.
              </li>
              <li>After a bot check, or while the connection costs data, it waits and says so.</li>
            </Bullets>
            <On system="Windows">
              Grabmux has to be running at that time.{' '}
              <TextLink href="/docs/keep-running">Let it run beside the clock</TextLink>.
            </On>
            <On system="Android">Android wakes Grabmux at about that time.</On>
          </>
        ),
      },
      {
        heading: 'Change or stop it',
        needs: 'followAlone',
        content: (
          <p>
            In the same place you can pause it, change its quality, folder and time, or remove it.
            Your files stay.
          </p>
        ),
      },
    ],
    related: ['playlists-and-channels', 'collections', 'data-and-speed'],
    written,
  },
  {
    id: 'part-of-a-video',
    group: 'save',
    name: 'Save only a part of a video',
    short: 'A part of a video',
    title: 'Save only a part of a video: cut it before the download',
    description:
      'Set a start and an end or tick single chapters, and Grabmux downloads only that part. When a cut begins early, and how to cut to the exact second.',
    lead: (
      <>
        Set a start and an end, or take single chapters. Only this part is downloaded.
        <Only of="part" />
      </>
    ),
    functions: ['part'],
    words:
      'clip cut trim section start end time range chapter scene exact second crop several parts',
    sections: [
      {
        heading: 'Choose the part',
        content: (
          <>
            <Steps>
              <li>Paste the link and choose the quality.</li>
              <li>
                Open <To name="part" />.
              </li>
              <li>Drag the ends, type the times like 1:05, or tick chapters.</li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <Shot
              app="pc"
              screen="part"
              alt="The page of Grabmux where a part of a video is chosen, with a yellow bar between the start and the end"
            >
              The yellow bar is what you get.
            </Shot>
            <p>
              With <Press>Add another part</Press> you save several parts in one go. Each becomes a
              file of its own.
            </p>
            <Permission />
          </>
        ),
      },
      {
        heading: 'Why it can begin a little early',
        content: (
          <p>
            Nothing is converted, and a video can only begin with a full picture. So the file can
            begin a few seconds before your start.
          </p>
        ),
      },
      {
        heading: 'Cut to the exact second',
        content: (
          <p>
            <Press>Cut to the exact second</Press> converts the video. That takes longer, and the
            picture is not exactly the original any more.
          </p>
        ),
      },
    ],
    related: ['one-file-per-chapter', 'quality-and-format', 'keep-a-file-small'],
    written,
  },
  {
    id: 'one-file-per-chapter',
    group: 'save',
    name: 'Save each chapter as a file',
    short: 'One file for each chapter',
    title: 'Split a video into its chapters, one file for each',
    description:
      'For a course, a concert or a long mix with chapters: save each chapter as a file of its own in Grabmux, with its number and name in one folder.',
    lead: (
      <>
        A course, a concert or a mix with chapters becomes one numbered file for each of them.
        <Only of="split" />
      </>
    ),
    functions: ['split'],
    words: 'split chapters album concert course lesson mix tracks separate files audiobook',
    sections: [
      {
        heading: 'Split it',
        content: (
          <Steps>
            <li>Paste the link of a video that has chapters.</li>
            <li>
              Open <To name="split" />.
            </li>
            <li>Leave out the chapters that you do not want.</li>
            <li>
              Press <Press>Download</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'What you get',
        content: (
          <Bullets>
            <li>A folder with the title of the video, and files like “03 - Chapter”.</li>
            <li>Each file with its own title and number, so a music player keeps the order.</li>
            <li>With Audio only, the same for sound.</li>
          </Bullets>
        ),
      },
      {
        content: (
          <Know>
            <p>
              Nothing is converted, so a video file can begin a few seconds before its chapter.
              Sound begins at the right place.
            </p>
          </Know>
        ),
      },
    ],
    related: ['part-of-a-video', 'only-the-sound', 'names-and-folders'],
    written,
  },
  {
    id: 'live-streams',
    group: 'save',
    name: 'Record a live stream',
    short: 'Live streams',
    title: 'Record a live stream, or wait for a planned one',
    description:
      'Record a public live stream from YouTube, Twitch, Kick, TikTok or Facebook from now on, or let Grabmux wait for a planned stream on YouTube.',
    lead: (
      <>
        Record a public stream from now on, or let Grabmux wait for a planned one.
        <Only of="streams" />
      </>
    ),
    functions: ['streams'],
    words:
      'live stream record twitch kick tiktok facebook youtube premiere scheduled planned dvr vod broadcast',
    sections: [
      {
        heading: 'Record a running stream',
        content: (
          <>
            <Steps>
              <li>Paste the link while the stream is running.</li>
              <li>
                Press <Press>Record from now</Press>. What was shown before is not in the file.
              </li>
              <li>
                Press <Press>Stop and save</Press> when you have enough, or let it end with the
                stream.
              </li>
            </Steps>
            <p>
              It works with YouTube, Twitch, Kick, TikTok and Facebook. You can also choose a time
              or a size at which the recording ends.
            </p>
            <Permission />
          </>
        ),
      },
      {
        heading: 'Wait for a planned one',
        content: (
          <>
            <p>
              Paste the link of a planned stream on YouTube and press <Press>Wait and record</Press>
              . For a premiere, the button is <Press>Save when it is published</Press>. Grabmux
              waits for up to {MAX_PLANNED} of them.
            </p>
            <On system="Windows">
              {hasOn('windows', 'background')
                ? 'Leave Grabmux running, also beside the clock.'
                : 'Leave Grabmux open.'}
            </On>
            {onlyOn('streams') !== 'Windows' && (
              <On system="Android">
                An alarm wakes it. Android 15 and newer allow about 6 hours of recording a day while
                Grabmux is not on the screen.
              </On>
            )}
          </>
        ),
      },
      {
        heading: 'After the stream',
        content: (
          <p>
            A stream that has ended is saved like any other video, once its site has made one of it.
            That can take some hours.
          </p>
        ),
      },
    ],
    related: ['quality-and-format', '/sites', 'keep-running'],
    written,
  },
  {
    id: 'subtitles',
    group: 'save',
    name: 'Save subtitles',
    short: 'Subtitles',
    title: 'Save the subtitles of a video, beside it or inside it',
    description:
      'Choose the languages of the subtitles in Grabmux, save them as a file or inside the video, and know which ones were made by speech recognition.',
    lead: 'In the languages you choose, as a file beside the video or inside it.',
    functions: ['subtitles', 'extras'],
    words:
      'captions srt vtt ass lrc txt language translate translation cc automatic closed captions transcript',
    sections: [
      {
        heading: 'Choose the languages',
        content: (
          <>
            <Steps>
              <li>Paste the link and choose the quality.</li>
              <li>
                Open <To name="subtitles" /> and select the languages.
              </li>
              <li>Choose whether they go beside the video or inside the file.</li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <p>
              Languages that you always want are in <To name="usualSubtitles" />.
            </p>
          </>
        ),
      },
      {
        heading: 'Automatic ones',
        content: (
          <p>
            Languages marked “automatic” were made by YouTube with speech recognition, so they can
            have mistakes.{' '}
            <If has="extras">
              Machine translations are made from these, behind a button of their own.
            </If>
          </p>
        ),
      },
      {
        heading: 'Without the video',
        needs: 'extras',
        content: (
          <p>
            Open <To name="extras" />, choose Subtitles, and leave out the video. You then get only
            the file with the words.
            <Only of="extras" />
          </p>
        ),
      },
      {
        heading: 'See them while watching',
        needs: 'subtitlesWhileWatching',
        content: (
          <p>
            While you <TextLink href="/docs/watch">watch a saved video</TextLink>, open{' '}
            <Press>Options</Press> and then <Press>Subtitles</Press>.
          </p>
        ),
      },
    ],
    related: ['read-the-text', 'language-of-the-sound', 'extra-files'],
    written,
  },
  {
    id: 'language-of-the-sound',
    group: 'save',
    name: 'Choose the language of the sound',
    short: 'Language of the sound',
    title: 'Save a dubbed video in the language you want',
    description:
      'Some videos have their sound in several languages. How to choose one or more in Grabmux, and how to tell the original from a dubbed version.',
    lead: (
      <>
        Some videos have their sound in several languages. Without a choice, you get the original.
        <Only of="soundLanguage" />
      </>
    ),
    functions: ['soundLanguage'],
    words: 'dub dubbed audio track language original translated multi language',
    sections: [
      {
        heading: 'Choose a language',
        content: (
          <>
            <p>
              Open <To name="soundLanguage" />. The list says which one is the original, which are
              dubbed, and which of these a machine has spoken. The line is there only if the video
              has several.
            </p>
            <p>
              One video file can hold up to five of them. Players begin with the first one that you
              chose.
            </p>
          </>
        ),
      },
      {
        heading: 'For a playlist',
        content: (
          <p>
            Choose one language before you start. A video that does not have it gets its usual
            sound, and Grabmux says so.
          </p>
        ),
      },
    ],
    related: ['subtitles', 'playlists-and-channels'],
    written,
  },
  {
    id: 'whatsapp-statuses',
    group: 'save',
    name: 'Save WhatsApp statuses',
    short: 'WhatsApp statuses',
    title: 'Save the photos and videos of WhatsApp statuses',
    description:
      'On Android, Grabmux can copy the photos and videos of WhatsApp statuses that you have watched in the last 24 hours. The steps, and what to respect.',
    lead: 'WhatsApp keeps statuses that you have watched on your phone for about 24 hours. Grabmux can copy them. This works only on Android.',
    functions: ['statuses'],
    words: 'status story whatsapp business photo picture video save copy friends 24 hours',
    sections: [
      {
        heading: 'Save a status',
        content: (
          <>
            <Steps>
              <li>Watch the status in WhatsApp.</li>
              <li>
                Open Grabmux and tap <Press>Statuses</Press>
                {isNew ? ' at the bottom' : ' at the top'}. It is there only if WhatsApp is on the
                phone.
              </li>
              <li>
                The first time, press <Press>Choose the folder</Press>. Android opens the right one.
                Allow Grabmux to read it.
              </li>
              <li>
                Tap a status to see it large, and press <Press>Save</Press> there.
              </li>
            </Steps>
            <Shot
              app="phone"
              screen="statuses"
              alt="The page Statuses of Grabmux on a phone, with photos and videos and a circle to tick on each"
            >
              Nothing is saved by itself.
            </Shot>
          </>
        ),
      },
      {
        heading: 'Save several',
        content: (
          <p>
            Tap the circles of the statuses, or hold one of them, and press <Press>Save</Press>.
            {isNew && ' All, Videos and Photos above them show only one kind.'}
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>
              Ask the person who posted it before you share it with others. An update of WhatsApp
              can move the folder, and then this stops until Grabmux has an update too. Grabmux does
              not belong to WhatsApp, and WhatsApp has not approved it.
            </p>
          </Know>
        ),
      },
    ],
    related: ['send-in-whatsapp', 'watch', 'pc-and-phone'],
    written,
  },
  {
    id: 'instagram-stories',
    group: 'save',
    name: 'Save Instagram stories',
    short: 'Instagram stories',
    title: 'Save stories and highlights of public Instagram accounts',
    description:
      'Grabmux can save stories and highlights of public Instagram accounts with your sign-in. How it works, and why a spare account is the better choice.',
    lead: 'Stories and highlights of public accounts, with a sign-in for Instagram.',
    functions: ['stories', 'storyPhotos'],
    words: 'instagram story highlight insta reel sign-in cookies account ban photo',
    sections: [
      {
        heading: 'Save a story',
        content: (
          <Steps>
            <li>
              <TextLink href="/docs/sign-in-to-a-site">Add a sign-in for Instagram</TextLink>.
              Instagram shows stories to nobody without one.
            </li>
            <li>Copy the link of the story or the highlight and paste it.</li>
            <li>Read the notice, and open the story.</li>
            <li>
              Choose what you want and press <Press>Download</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Before you do it',
        content: (
          <Bullets>
            <li>Instagram may list your account among the people who watched the story.</li>
            <li>
              It can warn or block an account that opens many stories in this way. Open only a few,
              and use a spare account.
            </li>
            <li>Private accounts and stories for close friends are left out.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Photos too',
        needs: 'storyPhotos',
        content: (
          <p>
            Many stories are photos. Grabmux saves them unchanged, in the best size that Instagram
            gives.
          </p>
        ),
      },
    ],
    related: [
      'sign-in-to-a-site',
      '/help/story-ended',
      '/help/account-check',
      'videos-you-may-save',
    ],
    written,
  },
  {
    id: 'photos-of-posts',
    group: 'save',
    name: 'Save the photos of a post',
    short: 'Photos of posts',
    title: 'Save all photos and videos of a public post',
    description:
      'Many posts are photos, or mix photos and videos. Paste the link of a public post in Grabmux, tick what you want, and save it unchanged.',
    lead: 'Paste the link of a public post. Its photos and videos stand there together, and you tick what you want.',
    functions: ['photos'],
    words:
      'photo picture image jpg png webp slideshow carousel post instagram tiktok x twitter reddit',
    sections: [
      {
        heading: 'Save them',
        content: (
          <Steps>
            <li>Copy the link of the post and paste it.</li>
            <li>All of it is ticked. Take away what you do not want.</li>
            <li>
              Press <Press>Download</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>Photos are saved unchanged, in the best size that the site gives.</li>
            <li>Under Saved, the photos of one post stand together.</li>
            <li>
              Photos often show other people. Save only what you may save, and ask before you share
              it.
            </li>
          </Bullets>
        ),
      },
    ],
    related: ['/sites', 'instagram-stories', 'videos-you-may-save'],
    written,
  },
  {
    id: 'search-youtube',
    group: 'save',
    name: 'Search YouTube in Grabmux',
    short: 'Search YouTube',
    title: 'Search YouTube inside Grabmux, without a browser',
    description:
      'Type words in place of a link, and Grabmux searches YouTube for you. Open a result, or tick several and save them one after another.',
    lead: (
      <>
        No link at hand? Type words where the link goes, and search YouTube from there.
        <Only of="search" />
      </>
    ),
    functions: ['search'],
    words: 'find search youtube results words title no link',
    sections: [
      {
        heading: 'Search',
        content: (
          <Steps>
            <li>
              {isNew
                ? 'Type a few words in the field at the top. On a phone, tap Search first.'
                : 'Type a few words in the field for the link.'}
            </li>
            <li>
              Press <Press>Search YouTube</Press>. Your words go to YouTube only then.
            </li>
            <li>Press a result to open it, or tick several for the queue.</li>
          </Steps>
        ),
      },
      {
        heading: 'Your own videos',
        needs: 'look',
        content: (
          <p>
            The same field also finds{' '}
            <TextLink href="/docs/find-your-files">what you saved</TextLink>, before you ask
            YouTube.
          </p>
        ),
      },
    ],
    related: ['save-several-videos', 'find-your-files'],
    written,
  },
  {
    id: 'save-your-choices',
    group: 'save',
    name: 'Save your choices as a preset',
    short: 'Presets',
    title: 'Presets: use the same quality and format again',
    description:
      'A preset keeps the quality, format and subtitles that you like, so one press brings them back. Grabmux begins with three of them.',
    lead: (
      <>
        A preset remembers a quality, a format and subtitles under one name.
        <Only of="presets" />
      </>
    ),
    functions: ['presets'],
    words: 'preset default favourite settings profile template music small file best remember',
    sections: [
      {
        heading: 'Use one',
        content: (
          <p>
            Open <To name="preset" /> and choose one. Grabmux begins with <Press>Best video</Press>,{' '}
            <Press>Music</Press> for MP3, and <Press>Small file</Press> with 480p.
          </p>
        ),
      },
      {
        heading: 'Make your own',
        content: (
          <Steps>
            <li>Choose the quality, format and subtitles for a video.</li>
            <li>
              Press <Press>Save as preset</Press> and give it a name.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Change them, or use one always',
        content: (
          <p>
            Both are in <To name="editPresets" />.
          </p>
        ),
      },
    ],
    related: ['quality-and-format', 'all-options', 'subtitles'],
    written,
  },
  {
    id: 'sponsor-parts',
    group: 'save',
    name: 'Leave out sponsor parts',
    short: 'Sponsor parts',
    title: 'Mark or remove the sponsor parts of a video',
    description:
      'Grabmux can mark sponsor messages as chapters or leave them out of the file. Where the times come from, and what else can be left out.',
    lead: (
      <>
        Mark the sponsor messages of a YouTube video as chapters, or leave them out of the file.
        <Only of="sponsors" />
      </>
    ),
    functions: ['sponsors'],
    words: 'sponsorblock advertising ads intro outro subscribe skip remove segments',
    sections: [
      {
        heading: 'Switch it on',
        content: (
          <Steps>
            <li>
              Open <To name="sponsors" />.
            </li>
            <li>Choose whether the parts are marked or removed.</li>
            <li>Choose what counts as such a part, like a sponsor, a beginning or an end.</li>
          </Steps>
        ),
      },
      {
        heading: 'Where the times come from',
        content: (
          <p>
            From SponsorBlock, a free service that viewers fill in. Grabmux asks it only after your
            yes, and sends four characters that many videos share, so it does not learn which video
            is yours. A new or little known video is often not in it.
          </p>
        ),
      },
      {
        content: (
          <Know>
            <p>
              Nothing is converted when a part is removed, so a cut can be a little early or late.
              Sponsor messages pay for many videos.
            </p>
          </Know>
        ),
      },
    ],
    related: ['part-of-a-video', 'one-file-per-chapter'],
    written,
  },
  {
    id: 'keep-a-file-small',
    group: 'save',
    name: 'Keep a file below a size',
    short: 'Largest file size',
    title: 'Keep a video below 16, 25, 50 or 100 MB',
    description:
      'Some mail and chat programs take only small files. Set the largest size in Grabmux, and it chooses the best version of the video that fits.',
    lead: (
      <>
        For a mail or a chat that takes only small files. Grabmux chooses the best version that
        fits.
        <Only of="sizeLimit" />
      </>
    ),
    functions: ['sizeLimit'],
    words: 'size limit small mb megabyte compress whatsapp discord email attachment reduce',
    sections: [
      {
        heading: 'Set the size',
        content: (
          <Steps>
            <li>
              Open <To name="sizeLimit" />.
            </li>
            <li>Choose 16, 25, 50 or 100 MB, or type another number.</li>
            <li>Look at the resolution that is left, and start.</li>
          </Steps>
        ),
      },
      {
        heading: 'If nothing fits',
        content: (
          <p>
            Nothing is converted for this. So a long video may have no version that is small enough.
            Grabmux says so and offers the smallest one. A{' '}
            <TextLink href="/docs/part-of-a-video">part of the video</TextLink> or{' '}
            <TextLink href="/docs/only-the-sound">only the sound</TextLink> is smaller.
          </p>
        ),
      },
    ],
    related: ['quality-and-format', 'part-of-a-video', 'send-in-whatsapp'],
    written,
  },
  {
    id: 'extra-files',
    group: 'save',
    name: 'Save the picture and description',
    short: 'Extra files',
    title: 'Save the thumbnail, description and link of a video',
    description:
      'Beside the video, Grabmux can save its preview picture, its description, a link to its page and a file with its details, or only one of these.',
    lead: (
      <>
        The preview picture, the description and the link of a video can become files of their own.
        <Only of="extras" />
      </>
    ),
    functions: ['extras'],
    words: 'thumbnail cover picture description metadata json link info jpg details only',
    sections: [
      {
        heading: 'Choose the files',
        content: (
          <>
            <p>
              Open <To name="extras" />. They get the name of the video and lie beside it.
            </p>
            <Bullets>
              <li>
                <b>Picture:</b> the largest one that the site has.
              </li>
              <li>
                <b>Description:</b> a text that begins with title, channel, day and link.
              </li>
              <li>
                <b>Link:</b> on a PC, a file that opens the page with a double click.
              </li>
              <li>
                <b>Details:</b> a JSON file for other programs.
              </li>
            </Bullets>
          </>
        ),
      },
      {
        heading: 'Without the video',
        content: <p>Choose only these files there, and the video itself is not downloaded.</p>,
      },
      {
        heading: 'Inside the file',
        content: (
          <p>
            Title, channel, day, chapters and a cover can also go into the video file itself. That
            is in <To name="insideFile" />.
          </p>
        ),
      },
    ],
    related: ['names-and-folders', 'subtitles'],
    written,
  },
  {
    id: 'names-and-folders',
    group: 'save',
    name: 'Choose file names and folders',
    short: 'Names and folders',
    title: 'Choose how files are named and sorted into folders',
    description:
      'Put the channel or the date into the names of your files, make a folder for each site or channel, and give one video a name of its own.',
    lead: (
      <>
        Put the channel or the date into file names, or get a folder for each site or channel.
        <Only of="fileNames" />
      </>
    ),
    functions: ['fileNames', 'rename'],
    words: 'rename name title file folder directory pattern template date id sort organize',
    sections: [
      {
        heading: 'For all videos',
        content: (
          <>
            <p>
              Open <To name="fileNames" />. An example shows what the next file will be called.
            </p>
            <Bullets>
              <li>
                <Press>File names</Press>: the title alone, or with the channel or the date.
              </li>
              <li>
                <Press>Folder for each site</Press> and <Press>Folder for each channel</Press> sort
                them by themselves.
              </li>
              <li>
                <Press>Date of the file</Press>: the day of the download, or the day it was
                published.
              </li>
            </Bullets>
            <p>Files that you have already keep their names.</p>
          </>
        ),
      },
      {
        heading: 'For one video',
        needs: 'rename',
        content: (
          <p>
            Before saving, open <Press>Options</Press> and then <Press>Name</Press>. Afterwards,{' '}
            <Press>Change name</Press> in the menu of a saved video changes the file, its entry and
            the files beside it together. If you leave the name empty, it is the title of the site
            again.
          </p>
        ),
      },
    ],
    related: ['find-your-files', 'extra-files', 'collections'],
    written,
  },
  {
    id: 'untested-sites',
    group: 'save',
    name: 'Try a site that nobody tested',
    short: 'Untested sites',
    title: 'Save from a website that is not on the list of sites',
    description:
      'Grabmux knows a list of tested sites, and you can try others. What the notice means, what stays out, and how to switch this off.',
    lead: (
      <>
        Your site is not on <TextLink href="/sites">the list</TextLink>? Paste the link anyway and
        try it.
        <Only of="untested" />
      </>
    ),
    functions: ['untested'],
    words: 'other site unsupported website not supported any site generic embed',
    sections: [
      {
        heading: 'Try it',
        content: (
          <>
            <p>
              Grabmux says that nobody has tested it with this site. Press <Press>Try it</Press>,
              and it looks for public videos on the page. It may not work there.
            </p>
            <p>
              Copy-protected, paid and private videos stay out, and so do videos with an age limit.
            </p>
          </>
        ),
      },
      {
        heading: 'Switch it off',
        content: (
          <p>
            <To name="untested" /> decides whether Grabmux opens such links at all.
          </p>
        ),
      },
    ],
    related: ['/sites', '/docs/messages', 'videos-you-may-save'],
    written,
  },
  {
    id: 'sign-in-to-a-site',
    group: 'save',
    name: 'Add a sign-in for a site',
    short: 'Sign-in for a site',
    title: 'Add a sign-in when a site asks for one',
    description:
      'Some sites show certain public videos only to people who are signed in. When a sign-in helps in Grabmux, how to add it, and what can go wrong.',
    lead: 'You need one only when a message asks for it. It never opens private or paid videos.',
    functions: ['signIn'],
    words:
      'login sign in account cookies cookies.txt age restricted instagram facebook tiktok reddit x youtube password',
    sections: [
      {
        heading: 'Add it',
        content: (
          <>
            <p>
              The message in Grabmux leads you through it. In short: you sign in on the site in your
              own browser, save its sign-in as a file, and choose that file in Grabmux. Grabmux
              never asks for a password.
            </p>
            <Know>
              <p>
                Whoever has that file can use the account. Delete it from your Downloads folder
                afterwards.
              </p>
            </Know>
          </>
        ),
      },
      {
        heading: 'What to think of first',
        content: (
          <Bullets>
            <li>The site can see what that account downloads, and may limit or ban it.</li>
            <li>So use a spare account, and not the one you need.</li>
            <li>The sign-in is kept encrypted on your device and sent only to that site.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Remove it',
        content: (
          <p>
            Open <To name="signIns" /> and press <Press>Delete sign-in</Press>.
          </p>
        ),
      },
    ],
    related: ['/help/sign-in', '/help/bot-check', '/privacy'],
    written,
  },
  {
    id: 'videos-you-may-save',
    group: 'save',
    name: 'Which videos may I save?',
    short: 'Videos you may save',
    title: 'Which videos may I save? Three kinds that are fine',
    description:
      'Your own videos, videos with a free licence and videos whose owner said yes. That everyone can watch a video is not a permission to save it.',
    lead: 'That everyone can watch a video is not a permission. These three kinds are fine.',
    functions: ['save'],
    words:
      'legal law copyright allowed permission licence creative commons terms illegal fair use drm private',
    sections: [
      {
        content: (
          <Bullets>
            <li>
              <b>Your own videos,</b> for example when you no longer have the original file. The
              video has to be public.
            </li>
            <li>
              <b>Videos with a free licence.</b> Some owners allow everyone to use their work. The
              description of the video says so, and the licence says what you have to do, such as
              naming the maker.
            </li>
            <li>
              <b>Videos whose owner said yes.</b> Ask them, and keep the answer.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'What Grabmux leaves alone',
        content: (
          <>
            <Bullets>
              <li>Private, members-only and purchased videos</li>
              <li>Copy-protected (DRM) videos</li>
            </Bullets>
            <p>
              YouTube’s terms generally prohibit downloading without permission, and copyright still
              applies. <TextLink href="/terms">The terms of Grabmux</TextLink> say more.
            </p>
          </>
        ),
      },
    ],
    related: ['', '/terms', '/sites'],
    written,
  },
]
