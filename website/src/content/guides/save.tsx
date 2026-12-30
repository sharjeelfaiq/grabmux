import { MOST_A_DAY, MOST_AT_ONCE, MOST_GB_A_DAY } from '@app/facts/lists/follow'
import { MAX_PLANNED } from '@app/facts/live/planned'
import { FileTypes } from '@/components/file-types'
import { If, Know, On, Only, Permission, Press, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { Shot } from '@/components/shot'
import type { Guide } from '@/content/guide'
import { hasOn, onlyOn } from '@/lib/site'

const written = '2026-12-27'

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
    functions: ['quality', 'fileDetails', 'moreTypes', 'completeFile'],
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
              <To name="usualQuality" />, and <Press>Save now</Press> takes it while Grabmux still
              reads the video.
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
            <Press>Show all versions</Press> lists every version with its frame rate and size. HDR
            and more than 30 pictures a second can be left out there too.
            <Only of="moreTypes" />
          </p>
        ),
      },
      {
        heading: 'If a quality is missing',
        content: (
          <p>
            Copy-protected versions are left out. YouTube sometimes offers only a low quality with a
            sign-in. Grabmux says so, and <Press>Read without the sign-in</Press> looks once more.
          </p>
        ),
      },
      {
        heading: 'If a site states a wrong length',
        needs: 'completeFile',
        content: (
          <p>
            Grabmux checks each finished file. If its length is not what the site says, Grabmux
            looks into the file and keeps it when it is complete.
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
    title: 'Save only the sound of a video, as MP3 or unchanged',
    description:
      'Save music, a talk or a podcast without the picture in Grabmux. When the original format is best, when to take MP3, and how to correct the artist.',
    lead: 'Choose Audio only. The original format is the best one, and MP3 plays almost everywhere.',
    functions: ['quality', 'mp3', 'song', 'fileDetails'],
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
                Choose a format: <Press>Original</Press>, <Press>M4A</Press> or <Press>MP3</Press>.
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
              radio. It comes in high, normal and small.
            </li>
            <If has="moreTypes">
              <li>
                <b>Opus, FLAC and WAV</b> are for people who need them. FLAC and WAV are larger, but
                do not sound better.
                <Only of="moreTypes" />
              </li>
            </If>
          </Bullets>
        ),
      },
      {
        heading: 'The cover',
        needs: 'fileDetails',
        content: (
          <p>
            The picture of the video becomes the cover. A WebM file has no place for one, and
            YouTube often sends the original as WebM. You can change the cover in{' '}
            <To name="insideFile" />.
          </p>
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
      'playlist channel profile post all videos drama episodes bulk batch album list many whole course series folder filter date',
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
            <p>
              At first, only the newest 10 videos of a channel are ticked.{' '}
              <TextLink href="/sites">The list of sites</TextLink> says where this works.
            </p>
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
            the videos that are left. With more than 100 videos, Grabmux asks you once more.
          </p>
        ),
      },
      {
        heading: 'A post with several videos',
        content: (
          <p>
            Paste its link. All of its videos are ticked, and you take away what you do not want.
            <If has="photos" otherwise=" Photos in it are left out.">
              {' '}
              It is the same <TextLink href="/docs/photos-of-posts">with photos</TextLink>.
            </If>
          </p>
        ),
      },
    ],
    related: [
      'follow-a-channel',
      'save-several-videos',
      'names-and-folders',
      'tiktok-short-dramas',
    ],
    written,
  },
  {
    id: 'follow-a-channel',
    group: 'save',
    name: 'Get the new videos of a channel',
    short: 'Follow a channel',
    title: 'Follow a channel or playlist to get its new videos',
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
          <If
            has="followAlone"
            otherwise={
              <Steps>
                <li>Paste the link of the channel, playlist or profile.</li>
                <li>
                  Press <To name="follow" />.
                </li>
              </Steps>
            }
          >
            <Steps>
              <li>Paste the link of the channel.</li>
              <li>
                Press <Press>Follow this channel</Press>. For a playlist or a profile, the button
                has that name.
              </li>
              <li>
                Choose <Press>Only when I ask</Press>, <Press>Once a day</Press> or{' '}
                <Press>Once a week</Press>.
              </li>
              <li>
                Press <Press>Follow</Press>.
              </li>
            </Steps>
            <p>At first, “Only when I ask” is chosen, so nothing is saved without your word.</p>
          </If>
        ),
      },
      {
        heading: 'Look for new videos yourself',
        content: (
          <p>
            Open <To name="following" /> and press <Press>Look for new videos</Press>. What is new
            comes with ticks, and you choose what to save.
          </p>
        ),
      },
      {
        heading: 'Save new videos by itself',
        needs: 'followAlone',
        content: (
          <>
            <Bullets>
              <li>What the channel has already does not count as new.</li>
              <li>With more than {MOST_AT_ONCE} new videos at once, Grabmux asks you first.</li>
              <li>
                All that you follow brings at most {MOST_A_DAY} videos or {MOST_GB_A_DAY} GB a day,
                so it does not fill your drive.
              </li>
              <li>
                Your sign-ins are not used. After a bot check, it stops for that site and says so.
              </li>
            </Bullets>
            <On system="Windows">
              Grabmux has to be running, also{' '}
              <TextLink href="/docs/keep-running">beside the clock</TextLink>. If it was closed, it
              looks when you open it.
            </On>
            <On system="Android">
              Grabmux can be closed. Android decides when it may work, so a look can come late.
            </On>
          </>
        ),
      },
      {
        heading: 'Change or stop it',
        needs: 'followAlone',
        content: (
          <p>
            Under Following, each channel has <Press>Pause</Press> and <Press>Change</Press>. On a
            phone, they are behind its three dots. Change sets the quality, folder and time, and has{' '}
            <Press>Remove list</Press>. Your files stay.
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
        Set a start and an end, or take single chapters. Grabmux saves only this part.
        <Only of="part" />
      </>
    ),
    functions: ['part', 'quickExact'],
    words:
      'clip cut trim section start end time timestamp range chapter scene exact second crop several parts',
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
            <Press>Cut to the exact second</Press> converts the picture.
            <If
              has="quickExact"
              otherwise=" That takes longer, HDR is lost, and the picture is not exactly the original any more."
            >
              {null}
            </If>
          </p>
        ),
      },
      {
        heading: 'How much is converted',
        needs: 'quickExact',
        content: (
          <>
            <p>
              Only the short piece from your start to the next full picture. All that follows is
              copied, so it is quicker and stays the original. You do not see or hear where the two
              meet.
            </p>
            <p>
              Some videos do not allow that. Then all of the part is converted, and Grabmux says so.
              That takes longer, and HDR is lost.
            </p>
          </>
        ),
      },
      {
        heading: 'Links that name a time',
        content: (
          <p>
            The link of a YouTube clip has its part chosen already. If a link has a time, like
            ?t=90, Grabmux offers to begin there.
          </p>
        ),
      },
      {
        heading: 'Sites without single parts',
        content: (
          <p>
            Some sites send only the whole video. Grabmux then says so, cuts it on your device and
            deletes the rest.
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
              Open <To name="split" /> and switch it on.
            </li>
            <li>
              Leave out the chapters that you do not want. With{' '}
              <Press>Keep the whole video too</Press>, you get both.
            </li>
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
              It works with YouTube, Twitch, Kick, TikTok and Facebook. On Twitch and Kick, the link
              of the channel is enough. You can also choose a time or a size at which the recording
              ends. If the connection breaks off, Grabmux waits up to 3 minutes and then saves what
              it has.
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
                Grabmux is not on the screen. What was recorded until then is kept.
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
              <li>
                Choose <Press>Files beside it</Press> or <Press>Inside the video</Press>.
              </li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <If has="extras">
              <p>
                Languages that you always want are in <To name="usualSubtitles" />. If a video does
                not have one, it is saved without it, and Grabmux says so.
                <Only of="extras" />
              </p>
            </If>
          </>
        ),
      },
      {
        heading: 'Automatic ones',
        content: (
          <p>
            Languages marked “automatic” were made by speech recognition, so they can have mistakes.{' '}
            <If has="extras">
              <Press>Show machine translations</Press> offers other languages, made from these.
            </If>
          </p>
        ),
      },
      {
        heading: 'Which type of file',
        needs: 'extras',
        content: (
          <p>
            Nearly every player shows SRT. VTT is for web pages, ASS for editing, and LRC for music
            players. Text has only the words to read, without times.
            <Only of="extras" />
          </p>
        ),
      },
      {
        heading: 'Without the video',
        needs: 'extras',
        content: (
          <p>
            Open <To name="extras" />, choose Subtitles and then <Press>Only these files</Press>.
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
              chose. A file with only sound has one.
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
                Open Grabmux and tap <Press>Statuses</Press> at the bottom. It is there only if
                WhatsApp or WhatsApp Business is on the phone.
              </li>
              <li>
                The first time, press <Press>Choose the folder</Press>. Android opens the right one.
                Press <Press>Use this folder</Press> and then <Press>Allow</Press>.
              </li>
              <li>
                Tap a status to see it large, and press <Press>Save</Press> there. A video plays at
                once.
              </li>
              <li>Swipe up or down to see the next one.</li>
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
            Tap the circles of the statuses, or hold one and drag over others. Then press{' '}
            <Press>Save</Press>.
          </p>
        ),
      },
      {
        heading: 'Only videos or only photos',
        content: (
          <p>
            <Press>All</Press>, <Press>Videos</Press> and <Press>Photos</Press> stand above the
            statuses when there are both. Statuses with only text or a voice message are not there,
            because WhatsApp does not keep them.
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
    title: 'Save stories and highlights of public Instagram pages',
    description:
      'Grabmux can save stories and highlights of public Instagram accounts with your sign-in. How it works, and why a spare account is the better choice.',
    lead: (
      <>
        Stories and highlights of public accounts, with a sign-in for Instagram.
        <If
          has="storyPhotos"
          otherwise=" Instagram has changed how it shows them, so this may fail until the next version of Grabmux."
        >
          {null}
        </If>
      </>
    ),
    functions: ['stories', 'storyPhotos'],
    words:
      'instagram story highlight insta reel sign-in cookies account ban photo private locked close friends',
    sections: [
      {
        heading: 'Save a story',
        content: (
          <Steps>
            <li>
              <TextLink href="/docs/sign-in-to-a-site">Add a sign-in for Instagram</TextLink>.
              Instagram shows stories to nobody without one.
            </li>
            <li>Copy the link of the story or the highlight, and paste it on its own.</li>
            <li>
              Read the notice, and press <Press>Open the story</Press>.
            </li>
            <li>
              Choose what you want and press <Press>Download</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Private accounts',
        content: (
          <p>
            Grabmux never saves from private or locked accounts, on any site. Stories for close
            friends or for subscribers are left out too, also when your account may see them.
          </p>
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
            <li>Most stories end after a day. A highlight stays longer.</li>
          </Bullets>
        ),
      },
      {
        heading: 'Photos too',
        needs: 'storyPhotos',
        content: (
          <p>
            Many stories are photos. They stand in the list beside the videos. Grabmux saves them
            unchanged, in the best size that Instagram gives.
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
    id: 'tiktok-and-snapchat-stories',
    group: 'save',
    name: 'Save TikTok and Snapchat stories',
    short: 'TikTok and Snapchat stories',
    title: 'Save public stories from TikTok and Snapchat',
    description:
      'See the public stories of a TikTok or Snapchat account in Grabmux and save single ones, without a sign-in. What is left out, and what to respect.',
    lead: 'See the public stories of an account, and save those that you may save. You need no sign-in for it.',
    functions: ['otherStories'],
    words:
      'tiktok snapchat snap spotlight story username account photo video public private locked friends',
    sections: [
      {
        heading: 'Save a story',
        content: (
          <>
            <Steps>
              <li>
                Paste the link of the account. You can also type its user name together with the
                site.
              </li>
              <li>
                Its stories stand there as pictures. Tick the videos and photos that you want.
              </li>
              <li>Save them. They stay as they are on the site.</li>
            </Steps>
            <p>
              The link of a single story works too, where the site gives one. Under Saved, you see
              the site and the account.
            </p>
          </>
        ),
      },
      {
        heading: 'What of Snapchat can be saved',
        content: (
          <p>
            Public stories, and videos from Spotlight. A snap or a chat that a friend sent you can
            never be saved.
          </p>
        ),
      },
      {
        heading: 'Private accounts',
        content: (
          <p>
            Grabmux never saves from private or locked accounts, on any site. Stories for friends
            are left out too. If a site refuses, Grabmux says so and stops.
          </p>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>
              Stories end after about a day. Grabmux says so if one has ended, or if the account has
              none just now.
            </li>
            <li>
              Grabmux watches no accounts. It does not tell you about new stories and saves none by
              itself.
            </li>
            <li>Stories show other people. Ask them before you share one.</li>
          </Bullets>
        ),
      },
    ],
    related: ['instagram-stories', 'whatsapp-statuses', 'videos-you-may-save'],
    written: '2026-12-30',
  },
  {
    id: 'photos-of-posts',
    group: 'save',
    name: 'Save the photos of a post',
    short: 'Photos of posts',
    title: 'Save all photos and videos of a public post',
    description:
      'Many posts are photos, or mix photos and videos. Paste the link of a public post in Grabmux, tick what you want, and save it unchanged.',
    lead: 'Paste the link of a public post on Instagram, X or TikTok. Its photos and videos stand there together, and you tick what you want.',
    functions: ['photos'],
    words:
      'photo picture image jpg png webp slideshow carousel post instagram tiktok x twitter terminal',
    sections: [
      {
        heading: 'Save them',
        content: (
          <>
            <Steps>
              <li>Copy the link of the post and paste it.</li>
              <li>All of it is ticked. Take away what you do not want.</li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <p>
              A post with one photo needs no ticks. Several links and{' '}
              <TextLink href="/docs/save-several-videos">the queue</TextLink> work as for videos.
            </p>
          </>
        ),
      },
      {
        heading: 'What you get',
        content: (
          <Bullets>
            <li>
              Each photo unchanged, as JPG, PNG or WebP, in the best size that the site gives. Text
              or filters that the site adds are not in it.
            </li>
            <li>The sound of a TikTok post with photos too, if you want it.</li>
            <li>
              One entry under Saved for all photos of a post. You can look at them there and share
              them together.
            </li>
          </Bullets>
        ),
      },
      {
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>
              If one photo is gone, you get the others, and Grabmux says which one is missing.
            </li>
            <li>Private and paid posts are never saved, also not with a sign-in.</li>
            <li>The terminal can save photos too. AI apps only hear that a post has some.</li>
            <li>
              Photos often show other people. Save only what you may save, and ask before you share
              it.
            </li>
          </Bullets>
        ),
      },
    ],
    related: ['/sites', 'instagram-stories', 'tiktok-and-snapchat-stories'],
    written,
  },
  {
    id: 'threads-videos',
    group: 'save',
    name: 'Save videos from Threads',
    short: 'Videos from Threads',
    title: 'Save a video from a public post on Threads',
    description:
      'Paste the link of a public Threads post in Grabmux, or share it from the app on your phone, and save its videos. What works there and what does not.',
    lead: 'Paste the link of a public post with a video. On a phone, you can also share the post to Grabmux.',
    functions: ['threads'],
    words: 'threads threads.net threads.com meta instagram post video several private account',
    sections: [
      {
        heading: 'Save a video',
        content: (
          <>
            <Steps>
              <li>Copy the link of the post on Threads.</li>
              <li>
                Press <Press>Paste</Press> in Grabmux. You see the picture and the qualities that
                Threads has.
              </li>
              <li>If the post has several videos, take away those that you do not want.</li>
              <li>
                Press <Press>Download</Press>.
              </li>
            </Steps>
            <p>
              Links of threads.com and threads.net both work, also in the{' '}
              <TextLink href="/docs/save-from-a-terminal">terminal</TextLink> and in AI apps.
            </p>
            <Permission />
          </>
        ),
      },
      {
        heading: 'What is not saved',
        content: (
          <>
            <Bullets>
              <li>Posts with photos only</li>
              <li>Posts of private accounts</li>
              <li>Posts that Threads shows only after a sign-in</li>
              <li>Whole profiles and feeds</li>
            </Bullets>
            <p>For a post like that, Grabmux tells you the reason.</p>
          </>
        ),
      },
    ],
    related: ['/sites', 'share-to-grabmux', 'instagram-stories'],
    written: '2026-12-30',
  },
  {
    id: 'tiktok-short-dramas',
    group: 'save',
    name: 'Save episodes of short dramas on TikTok',
    short: 'Short dramas on TikTok',
    title: 'Save free episodes of short dramas on TikTok',
    description:
      'Short dramas on TikTok come in many episodes. Grabmux saves those that everyone can watch free of charge, one at a time or several from their list.',
    lead: 'Grabmux saves the episodes that everyone can watch free of charge and without a sign-in.',
    functions: ['shortDramas'],
    words: 'tiktok short drama series episode mini film paid locked free list all episodes',
    sections: [
      {
        heading: 'Save one episode',
        content: (
          <>
            <p>
              Copy its link in TikTok, paste it, and press <Press>Download</Press>. The quality and
              all other choices are the same as for any video.
            </p>
            <Permission />
          </>
        ),
      },
      {
        heading: 'Save several',
        content: (
          <Steps>
            <li>Copy the link of the list of episodes, and paste it.</li>
            <li>Tick the episodes that you want.</li>
            <li>
              Choose one quality for all of them, and press <Press>Download</Press>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'What stays out',
        content: (
          <p>
            Paid and locked episodes are not saved, also not if you have paid for them. TikTok
            sometimes holds an episode back and gives no reason. Grabmux then says that, and goes on
            with the next one.
          </p>
        ),
      },
    ],
    related: ['playlists-and-channels', '/sites', 'videos-you-may-save'],
    written: '2026-12-30',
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
              Type a few words in the field for the link.
              <If has="search" on="android">
                {' '}
                On a phone, tap <Press>Search</Press> at the top first.
              </If>
            </li>
            <li>
              Press <Press>Search YouTube</Press>. Your words go to YouTube only then.
            </li>
            <li>Press a result to open it, or tick several for the queue.</li>
          </Steps>
        ),
      },
      {
        content: <p>Grabmux does not keep the words that you searched for.</p>,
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
            <Press>Music</Press> for MP3, and <Press>Small file</Press> with 480p. Lists and several
            links can use them too. If a video lacks something, Grabmux says what it takes instead.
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
            <li>
              Choose <Press>Mark as chapters</Press> or <Press>Remove</Press>.
            </li>
            <li>Choose what counts as such a part, like a sponsor, a beginning or an end.</li>
          </Steps>
        ),
      },
      {
        heading: 'For one video',
        content: (
          <p>
            Before you save, Grabmux says how many parts were found and how long they are. One
            button keeps them in this video.
          </p>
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
      {
        content: (
          <Know>
            <p>
              Not every site tells how large its videos are. Then Grabmux cannot promise the limit,
              and says so.
            </p>
          </Know>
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
              Open <To name="extras" />. They get the name of the video and lie beside it. Lists can
              have them too.
            </p>
            <Bullets>
              <li>
                <b>Preview picture:</b> the largest one that the site has.
              </li>
              <li>
                <b>Description:</b> a text that begins with title, channel, day and link.
              </li>
              <li>
                <b>Link to the page:</b> on a PC, a file that opens it with a double click.
                <If has="extras" on="android">
                  {' '}
                  On a phone, the link is in the description.
                </If>
              </li>
              <li>
                <b>Details file:</b> a JSON file for other programs.
              </li>
            </Bullets>
          </>
        ),
      },
      {
        heading: 'Without the video',
        content: (
          <p>
            Choose <Press>Only these files</Press> there, and the video itself is not downloaded.
          </p>
        ),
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
                <Press>File names</Press>: the title alone, or with the channel or the date.{' '}
                <Press>ID in the file name</Press> can be switched off.
              </li>
              <li>
                <Press>Folder for each site</Press> and <Press>Folder for each channel</Press> sort
                them by themselves. A whole list has a folder of its own already.
              </li>
              <li>
                <Press>Date of the file</Press>: the day of the download, or the day it was
                published.
                <If has="fileNames" on="android">
                  {' '}
                  Android allows the second one only in Downloads.
                </If>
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
            Before saving, open <Press>Options</Press> and then <Press>Name</Press>. Below the field
            you see how the file will be called. If you leave it empty, it is the title of the site
            again. For only the sound, use <Press>Title and artist</Press>.
          </p>
        ),
      },
      {
        heading: 'After saving',
        needs: 'rename',
        content: (
          <p>
            <Press>Change name</Press> in the menu of a saved video changes the file, its entry and
            the files beside it together. No other file is ever replaced.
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
        heading: 'Good to know',
        content: (
          <Bullets>
            <li>
              Under <Press>Which sites work</Press> in the app, you can look for the name of a site.
            </li>
            <li>Paste or share such a link alone. In a list of links it is refused.</li>
            <li>If a page has several videos, you see the first ten.</li>
            <li>Streams that are running are not recorded there.</li>
          </Bullets>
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
    related: ['/sites', 'when-a-site-changes', 'videos-you-may-save'],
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
    functions: ['signIn', 'ageLimit'],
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
                Whoever has that file can use the account. Grabmux offers to delete it afterwards.
                Say yes.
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
        heading: 'Videos with an age limit',
        needs: 'ageLimit',
        content: (
          <p>
            If the account of the sign-in may watch such a video, Grabmux saves it. It does not get
            around the check.
            <Only of="ageLimit" />
          </p>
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
              <li>Private videos, and everything from private or locked accounts</li>
              <li>Stories for friends, also when you may see them</li>
              <li>Snaps and chats that a friend sent you</li>
              <li>Members-only, rented and purchased videos</li>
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
  {
    id: 'when-a-site-changes',
    group: 'start',
    name: 'If a site stops working',
    title: 'What to do when Grabmux cannot save from a site any more',
    description:
      'Video sites change without notice, and then saving from one of them can fail for everyone. Where to look, what to update, and how to tell us.',
    lead: 'Sites change without notice. Saving from one can then fail for everyone, until it is repaired.',
    functions: ['save', 'siteRepair'],
    words: 'broken stopped working site changed fault outage repair fix failed yt-dlp not reading',
    sections: [
      {
        heading: 'What you can do',
        content: (
          <Steps>
            <li>
              Look at <TextLink href="/sites">the list of sites</TextLink>. A known problem stands
              there with its day.
            </li>
            <li>
              Open <To name="versions" /> and press <Press>Install update</Press> if it is there.
            </li>
            <li>
              If that does not help, choose <Press>Preview</Press> in the same place. It has repairs
              earlier, but can have new faults.
            </li>
            <li>
              If the site still fails,{' '}
              <TextLink href="/docs/report-a-problem">tell us about it</TextLink>.
            </li>
          </Steps>
        ),
      },
      {
        heading: 'Quick repairs',
        needs: 'siteRepair',
        content: (
          <>
            <p>
              A small repair for one site can come without a new version of Grabmux. Grabmux looks
              for one together with the updates of its engine, and after a video has failed. It says
              nothing about you or the video then.
            </p>
            <Bullets>
              <li>
                Each repair is signed by the maker of Grabmux and tested on your device first.
              </li>
              <li>
                It is installed when you say so, or by itself if you allowed{' '}
                <Press>Keep downloads working by itself</Press>.
              </li>
              <li>
                You see which repair is in use in <To name="versions" />, and can switch it off
                there.
              </li>
              <li>It steps aside by itself once a new yt-dlp can read the site again.</li>
              <li>
                It never gets around a sign-in, a bot check, a country block or copy protection.
              </li>
            </Bullets>
          </>
        ),
      },
      {
        heading: 'If only one video fails',
        content: (
          <p>
            Then it is seldom the site.{' '}
            <TextLink href="/docs/messages">What the messages mean</TextLink> tells you the reason.
          </p>
        ),
      },
    ],
    related: ['keep-it-up-to-date', '/sites', '/docs/report-a-problem'],
    written: '2026-12-30',
  },
]
