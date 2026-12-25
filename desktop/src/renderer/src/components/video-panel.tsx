import type { Post, Video } from '@shared/api'
import { listBeside } from '@shared/list-link'
import { formatDuration } from '@shared/format-duration'
import { qualityName, withContainer } from '@shared/quality'
import { ChoicePanel } from '@/components/choice-panel'
import { FailureMessage } from '@/components/failure-message'
import { Frame, LargeImage, Tag, useLargePicture } from '@/components/picture'
import { ListPanel } from '@/components/list-panel'
import { BackToResults, closePanel, Footer, Simple } from '@/components/panel-parts'
import { PostVideos } from '@/components/post-videos'
import { SavedBefore } from '@/components/saved-before'
import { SearchPanel } from '@/components/search-panel'
import { AddLinksButton, SeveralLinks } from '@/components/several-links'
import { StoryNotice } from '@/components/story-notice'
import { Button } from '@/components/ui/button'
import { PanelTitle } from '@/components/ui/panel'
import { useAppStore } from '@shared/ui/app-store'
import { useIsCopiedLink } from '@shared/ui/copied-link'
import { useDownloadButtons, useReadVideo } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/download-store'
import { linkOffer } from '@shared/ui/link-offer'
import { postTitle } from '@shared/ui/post'
import { useQueueStore } from '@shared/ui/queue-store'
import { STORY_NOTICE } from '@shared/ui/story-notice'
import { videoFacts } from '@shared/ui/video-facts'
import { useVideoStore } from '@shared/ui/video-store'

/** Everything about a pasted link, above the page that stays as it is. */
export function VideoPanel() {
  const { state, readAgain, readWithPassword, updateAndRead } = useVideoStore()
  switch (state.status) {
    case 'empty':
    case 'rejected':
      return null
    case 'ready':
      return <ReadyVideo key={state.video.id} video={state.video} post={state.post} />
    case 'before-story':
      return (
        <Simple title={STORY_NOTICE.title}>
          <StoryNotice />
        </Simple>
      )
    case 'loading':
      return state.isUpdating ? (
        <Simple title="Updating the download engine">
          <p role="status" className="text-muted-foreground">
            Grabmux tests the update, then reads the video again.
          </p>
        </Simple>
      ) : (
        <Reading />
      )
    case 'list':
      return <ListPanel opened={state} />
    case 'search':
      return <SearchPanel />
    case 'several':
      return (
        <Simple
          title="Several links"
          footer={
            state.found.links.length > 0 && (
              <Footer>
                <AddLinksButton links={state.found.links} />
              </Footer>
            )
          }
        >
          <SeveralLinks found={state.found} />
        </Simple>
      )
    case 'failed':
      return (
        <Simple title="Not read">
          <CopiedNote />
          <FailureMessage
            failure={state.failure}
            problem={state.problem}
            onUpdate={() => void updateAndRead(state.failure)}
            onTryAgain={readAgain}
            onReadAgain={readAgain}
            onAnotherLink={closePanel}
            onPassword={readWithPassword}
          />
        </Simple>
      )
  }
}

function Reading() {
  const link = useVideoStore((state) => state.link)
  const saveLink = useQueueStore((state) => state.saveLink)
  const settings = useAppStore((state) => state.settings)
  const usual =
    settings && qualityName(withContainer(settings.defaultQuality, settings.defaultContainer))
  return (
    <Simple
      title="Reading the video's details"
      footer={
        <Footer>
          {/* The user does not have to wait for the details. */}
          <Button variant="default" size="large" onClick={() => void saveLink(link)}>
            Save now
          </Button>
        </Footer>
      }
    >
      <p role="status" className="text-muted-foreground">
        This can take up to half a minute. Wait to choose the quality and subtitles.
      </p>
      {usual && (
        <p>
          Or save it now with your usual quality from Settings: {usual}. The title appears when it
          is known.
        </p>
      )}
      <CopiedNote />
      <SavedBefore />
    </Simple>
  )
}

/** The user did not paste this link, so they should know where it is from. */
function CopiedNote() {
  if (!useIsCopiedLink()) return null
  return (
    <p className="text-sm text-muted-foreground">
      This is the link that you copied. You can switch this off in Settings.
    </p>
  )
}

/** The video was opened inside a playlist. */
function PlaylistBeside() {
  const { link, changeLink } = useVideoStore()
  const list = listBeside(link)
  if (!list) return null
  return (
    <div className="flex items-center justify-between gap-3">
      <p>This video is part of a playlist.</p>
      <Button onClick={() => changeLink(list.url, true)}>Show the playlist</Button>
    </div>
  )
}

/** The link says which part of the video it means. */
function OfferPart({ video }: { video: Video }) {
  const store = useVideoStore()
  const offer = linkOffer(store.link, video, store)
  if (!offer) return null
  return (
    <div className="flex items-center justify-between gap-3">
      <p>{offer.text}</p>
      <Button className="shrink-0" onClick={offer.choose}>
        {offer.action}
      </Button>
    </div>
  )
}

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, photos, chosen } = useReadVideo(video, post)
  const choices = useVideoStore()
  const download = useDownloadStore((state) => state.download)
  return (
    <ChoicePanel
      label={several ? postTitle(several) : 'Video'}
      video={chosen}
      choices={choices}
      hasSubtitles={!several}
      hasSeveralParts
      onClose={closePanel}
      head={
        <>
          {several ? (
            <>
              <PanelTitle title={postTitle(several)}>
                <Button onClick={closePanel}>Close</Button>
              </PanelTitle>
              <PostVideos post={several} />
            </>
          ) : (
            <VideoHead video={video} />
          )}
          <BackToResults />
          <PlaylistBeside />
          {!several && <OfferPart video={video} />}
          <CopiedNote />
          {!several && <SavedBefore />}
          {photos && <p className="text-muted-foreground">{photos}</p>}
        </>
      }
      footer={
        <Footer>
          <DownloadButtons />
        </Footer>
      }
    >
      {download.status === 'idle' && download.refusal && (
        <p role="alert" className="text-destructive">
          {download.refusal}
        </p>
      )}
    </ChoicePanel>
  )
}

function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds } = video
  const picture = useLargePicture(id, thumbnailUrl)
  return (
    <section
      aria-label="Video"
      className="relative space-y-3 short:flex short:gap-3 short:space-y-0 short:pr-20"
    >
      <Frame
        hasPicture={picture.url !== null}
        className="max-h-[32vh] w-full short:w-28 short:shrink-0 short:self-start"
      >
        <LargeImage picture={picture} />
        {durationSeconds !== null && (
          <Tag className="right-2 bottom-2">{formatDuration(durationSeconds)}</Tag>
        )}
      </Frame>
      <div className="min-w-0">
        <h2 className="line-clamp-3 text-xl leading-tight font-bold wrap-anywhere">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{videoFacts(video)}</p>
      </div>
      <Button className="absolute top-3 right-3 short:top-0 short:right-0" onClick={closePanel}>
        Close
      </Button>
    </section>
  )
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart) {
    return (
      <Button variant="default" size="large" disabled={isOff} onClick={() => void add()}>
        {addLabel}
      </Button>
    )
  }
  return (
    <>
      <Button className="min-h-13" disabled={isOff} onClick={() => void add()}>
        {addLabel}
      </Button>
      <Button variant="default" size="large" disabled={isOff} onClick={() => void start()}>
        {startLabel}
      </Button>
    </>
  )
}
