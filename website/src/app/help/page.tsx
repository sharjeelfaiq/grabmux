import { MAX_LINKS } from '@app/facts/sites/video-link'
import { FileTypes } from '@/components/file-types'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, Steps, TextLink, TextPage } from '@/components/parts'
import { TellUs } from '@/components/tell-us'
import { NEW_GUIDES, type Guide } from '@/content/new-guides'
import { ANSWERS, GROUPS, PROBLEMS, textOf } from '@/content/problems'
import { android, hasSites, isAndroidAhead, pageMetadata } from '@/lib/site'

const PAGE = {
  path: '/help',
  title: 'Grabmux help: save a video, queue, subtitles and messages',
  description:
    'How to save your first video, choose the quality, use the queue and subtitles, continue a download, and what each message of Grabmux means.',
}
export const metadata = pageMetadata(PAGE)

/** What the published versions call a button or part, before and since GM-139. */
const named = (before: string, since: string) =>
  hasSites ? since : isAndroidAhead ? `${before} (on a phone: ${since})` : before

const PHONE: Guide = {
  id: 'phone',
  name: 'What is different on a phone',
  content: (
    <Bullets>
      <li>
        In the YouTube app, choose “Share” and then Grabmux. You do not have to copy the link.
      </li>
      {isAndroidAhead && (
        <li>
          On a phone, Grabmux also saves videos from TikTok, Facebook and Instagram.{' '}
          <TextLink href="/sites">What works on each site</TextLink>
        </li>
      )}
      <li>
        “Plays anywhere” is chosen at first, because many phones cannot play the best quality well.
      </li>
      <li>Files go to the folder Grabmux in your Downloads.</li>
      <li>
        A download goes on when you use other apps or turn the screen off. A notification shows how
        far it is, and you can cancel it there.
      </li>
      <li>
        Android 15 and newer allow{' '}
        <TextLink href="https://developer.android.com/develop/background-work/services/fgs/timeout">
          about 6 hours of this a day
        </TextLink>{' '}
        while Grabmux is not on the screen. After that, open Grabmux and choose “Continue”.
      </li>
    </Bullets>
  ),
}

const GUIDES: Guide[] = [
  {
    id: 'first-video',
    name: 'Save your first video',
    content: (
      <>
        <Steps>
          <li>Open Grabmux{android ? '' : ' from the Start menu'}.</li>
          <li>Copy the address of a public YouTube video or Short from your browser.</li>
          <li>
            Choose {named('“Paste link”', '“Paste”')}. Reading the details can take a few seconds or
            longer.
          </li>
          <li>Look at the title and the picture, and choose the quality.</li>
          <li>Choose “Download”.</li>
        </Steps>
        <p>Save only videos that you own or have permission to save.</p>
      </>
    ),
  },
  {
    id: 'where',
    name: 'Where is the saved file?',
    content: (
      <p>
        In your Downloads folder{android && ', on a phone in the folder Grabmux there'}. You can
        choose another one with “Change”, beside {named('“Save to”', '“Goes to”')}. For a video that
        is saved, “Show in folder” opens the place.
      </p>
    ),
  },
  {
    id: 'which-videos',
    name: 'Which videos may I save?',
    content: (
      <>
        <Bullets>
          <li>
            <strong className="font-semibold">Your own videos,</strong> for example when you no
            longer have the original file. The video has to be public.
          </li>
          <li>
            <strong className="font-semibold">Videos with a free licence.</strong> Some owners allow
            everyone to use their work. The description of the video says so, and the licence says
            what you have to do, such as naming the maker.
          </li>
          <li>
            <strong className="font-semibold">Videos whose owner said yes.</strong> Ask them, and
            keep the answer.
          </li>
        </Bullets>
        <p>
          That everyone can watch a video is not a permission. The{' '}
          <TextLink href="/terms">terms</TextLink> say more.
        </p>
      </>
    ),
  },
  {
    id: 'quality',
    name: 'Choose quality and format',
    content: (
      <>
        <Bullets>
          <li>
            <strong className="font-semibold">Best quality</strong> takes the best picture and sound
            that {hasSites ? 'the site' : 'YouTube'} offers for the video.
          </li>
          <li>
            <strong className="font-semibold">
              {hasSites ? 'A lower resolution' : 'Choose a resolution'}
            </strong>{' '}
            makes a smaller file, for example with 1080p or 720p.
          </li>
          <li>
            <strong className="font-semibold">Plays anywhere</strong> makes an MP4 that most players
            can open, usually up to 1080p.
          </li>
          <li>
            <strong className="font-semibold">Audio only</strong> saves the sound in its original
            format or as M4A.{hasSites && ' Or as MP3, which is converted.'}
            {isAndroidAhead && ' On a phone also as MP3, which is converted.'}
          </li>
        </Bullets>
        {hasSites && <FileTypes />}
        <p>
          MP4 and MKV are two kinds of files for the same picture and sound. If your player cannot
          open the file, changing between them seldom helps. Choose “Plays anywhere” instead.
        </p>
        <p>You can set your usual quality and format in Settings.</p>
      </>
    ),
  },
  {
    id: 'queue',
    name: 'Save several videos',
    content: (
      <>
        <p>
          Choose “Add to queue” instead of “Download”. Or paste up to {MAX_LINKS} links together,
          one on each line. Grabmux lists the links that it cannot use and says why.
        </p>
        <p>
          {hasSites
            ? 'Under “Next”,'
            : isAndroidAhead
              ? 'On the Queue page, on a phone under “Next”,'
              : 'On the Queue page,'}{' '}
          choose “Start queue”. The videos are saved one at a time, from top to bottom, and you can
          change their order
          {hasSites && ' with “Change list”'}
          {isAndroidAhead && ', on a phone with “Change list”'}. If one fails, the next one follows.
          Where another attempt can help, the failed one has a “Try again” button.
        </p>
      </>
    ),
  },
  {
    id: 'subtitles',
    name: 'Save subtitles',
    content: (
      <>
        <p>
          Below the quality, open {named('“Choose subtitles”', '“Subtitles”')} and select the
          languages. They are saved as SRT files beside the video or inside the video file.
        </p>
        <p>
          Languages marked “automatic” were made by YouTube with speech recognition, so they can
          have mistakes.
        </p>
      </>
    ),
  },
  {
    id: 'continue',
    name: 'Continue a download',
    content: (
      <>
        <p>
          After a lost connection, a restart or a crash,{' '}
          {hasSites || isAndroidAhead ? 'Grabmux' : 'the Download page'} lists the video under
          “Unfinished downloads”. Choose “Continue” to go on from where it stopped, or “Delete
          files” to free the space.
        </p>
        <p>
          When you cancel a download yourself, Grabmux asks whether to keep the unfinished files.
        </p>
      </>
    ),
  },
  ...NEW_GUIDES,
  ...(android ? [PHONE] : []),
  {
    id: 'website',
    name: 'How is Grabmux different from a website that saves videos?',
    content: (
      <>
        <p>
          A website needs no installation and works on a Mac or an iPhone too. For one video now and
          then, that is easier.
        </p>
        <p>
          Grabmux has to be installed. The video goes from its site straight to your device, and we
          see neither the link nor the file, because Grabmux has no server. It checks the picture,
          the sound and the length of each file, and goes on where it stopped after a lost
          connection.
        </p>
      </>
    ),
  },
  {
    id: 'install',
    name: 'Install, update or remove it',
    content: (
      <p>
        The Download page explains{' '}
        <TextLink href="/download#warning">why Windows warns you</TextLink>,{' '}
        <TextLink href="/download#check">how to check the file</TextLink>,{' '}
        <TextLink href="/download#updates">how updates work</TextLink> and{' '}
        <TextLink href="/download#remove">how to remove Grabmux</TextLink>.
        {android && (
          <>
            {' '}
            It also says{' '}
            <TextLink href="/download#android-install">how to install it on a phone</TextLink>.
          </>
        )}
      </p>
    ),
  },
]

export default function HelpPage() {
  return (
    <Page {...PAGE}>
      <TextPage
        title="Help"
        intro={
          <p>
            Does Grabmux show a message? <TextLink href="#messages">Find it by its title</TextLink>.
          </p>
        }
      >
        <Rows>
          {GUIDES.map(({ id, name, content }) => (
            <Row key={id} id={id} name={name}>
              {content}
            </Row>
          ))}
        </Rows>

        <h2 id="messages" className="mt-16 mb-6 title-part">
          What the messages mean
        </h2>
        <Rows>
          {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((group) => (
            <Row key={group} level={3} name={GROUPS[group]}>
              <ul className="space-y-1">
                {PROBLEMS.filter((kind) => ANSWERS[kind].group === group).map((kind) => (
                  <li key={kind}>
                    <a href={`/help/${kind}`} className="inline-block py-0.5 text-link">
                      {textOf(kind).title}
                    </a>
                  </li>
                ))}
              </ul>
            </Row>
          ))}
        </Rows>

        <p className="mt-10 max-w-[66ch]">
          Is your question not here? <TellUs verb="Ask" />
        </p>
      </TextPage>
    </Page>
  )
}
