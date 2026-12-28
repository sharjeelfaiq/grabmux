import type { Post, Video } from '@shared/api'
import { listBeside } from '@shared/facts/lists/list-link'
import { formatDuration } from '@shared/common/format-duration'
import { usualName } from '@shared/facts/video/preset'
import { ChoicePanel } from '../features/video/choice-panel'
import { FailureMessage } from '@/features/problems/failure-message'
import { Frame, LargeImage, Tag, useLargePicture } from '../ui/picture'
import { ListPanel } from '@/features/lists/list-panel'
import { LiveChoices } from '@/features/live/live-choices'
import { BackToResults, closePanel, Footer, Simple } from '../features/video/panel-parts'
import { PostVideos } from '@/features/sites/post-videos'
import { SavedBefore } from '@/features/saved/saved-before'
import { SearchPanel } from '@/features/search/search-panel'
import { AddLinksButton, SeveralLinks } from '@/features/sites/several-links'
import { Notice } from '../features/video/notice'
import { VideoOffers } from '../features/video/video-offers'
import { TextStep } from '@/features/text/video-text'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { PanelTitle } from '@/ui/panel'
import { useAppStore } from '@shared/ui/app/app-store'
import { canKeep, keepLink } from '@shared/ui/sign-in/bot-check'
import { useIsCopiedLink } from '@shared/ui/sites/copied-link'
import { useDownloadButtons, useReadVideo } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { STORY_NOTICE } from '@shared/ui/sites/story-notice'
import { canSaveAtOnce, UNTESTED_NOTICE } from '@shared/ui/sites/untested'
import { videoFacts } from '@shared/ui/video/video-facts'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useIsTextStep } from '@shared/ui/text/video-text-store'

/** Everything about a pasted link, above the page that stays as it is. */
export function VideoPanel() {
  const {
    link,
    state,
    preset,
    readAgain,
    readWithPassword,
    updateAndRead,
    openStory,
    tryUntested,
  } = useVideoStore()
  if (useIsTextStep()) return <TextStep />
  switch (state.status) {
    case 'empty':
    case 'rejected':
      return null
    case 'ready':
      return <ReadyVideo key={state.video.id} video={state.video} post={state.post} />
    case 'before-story':
      return (
        <Simple title={STORY_NOTICE.title}>
          <Notice {...STORY_NOTICE} onAgree={() => void openStory()} />
        </Simple>
      )
    case 'untested':
      return (
        <Simple title={UNTESTED_NOTICE.title(state.site)}>
          <Notice {...UNTESTED_NOTICE} onAgree={tryUntested} />
        </Simple>
      )
    case 'loading':
      return state.isUpdating ? (
        <Simple title="Updating the download engine" isWaiting>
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
          title={state.found.file?.name ?? 'Several links'}
          footer={
            state.found.links.length > 0 && (
              <Footer>
                <AddLinksButton found={state.found} preset={preset} />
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
            keep={canKeep(link) ? () => keepLink(link, preset) : undefined}
          />
        </Simple>
      )
  }
}

function Reading() {
  const link = useVideoStore((state) => state.link)
  const saveLink = useQueueStore((state) => state.saveLink)
  const settings = useAppStore((state) => state.settings)
  const canSave = canSaveAtOnce(link)
  const usual = canSave && settings && usualName(settings)
  return (
    <Simple
      title="Reading the video's details"
      isWaiting
      footer={
        canSave && (
          <Footer>
            {/* The user does not have to wait for the details. */}
            <Button variant="default" size="large" onClick={() => void saveLink(link)}>
              Save now
            </Button>
          </Footer>
        )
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
      <Button variant="plain" className="-mr-2" onClick={() => changeLink(list.url, true)}>
        Show the playlist
      </Button>
    </div>
  )
}

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, isLive, isFinished, label, rest, chosen } = useReadVideo(video, post)
  const choices = useVideoStore()
  return (
    <ChoicePanel
      label={label}
      video={chosen}
      choices={choices}
      isGeneral={several !== null}
      hasSubtitles={isFinished}
      hasSeveralParts
      onClose={closePanel}
      head={
        <>
          {several ? (
            <>
              <PanelTitle title={label} onClose={closePanel} />
              <PostVideos post={several} />
            </>
          ) : (
            <VideoHead video={video} />
          )}
          <BackToResults />
          <PlaylistBeside />
          {isFinished && !video.isPhoto && <VideoOffers video={video} />}
          <CopiedNote />
          {isFinished && <SavedBefore />}
          {rest && <p className="text-muted-foreground">{rest}</p>}
        </>
      }
      footer={
        <Footer note={<DownloadRefusal />}>
          <DownloadButtons />
        </Footer>
      }
    >
      {isLive && <LiveChoices choices={choices} />}
    </ChoicePanel>
  )
}

/** Beside the button that was pressed, because the choices can be longer than the window. */
function DownloadRefusal() {
  const { download } = useDownloadStore()
  if (download.status !== 'idle' || !download.refusal) return null
  return (
    <p role="alert" className="text-destructive">
      {download.refusal}
    </p>
  )
}

function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds, isLive } = video
  const picture = useLargePicture(id, thumbnailUrl)
  return (
    <section
      aria-label="Video"
      className="relative space-y-3 short:flex short:gap-3 short:space-y-0 short:pr-9"
    >
      {/* From edge to edge, except where a small one stands beside the title. */}
      <div className="shrink-0 not-short:-mx-5 not-short:-mt-5">
        <Frame
          hasPicture={picture.url !== null}
          travels={{ videoId: id, kind: 'panel' }}
          className="max-h-[27vh] w-full rounded-none short:w-32 short:rounded-md"
        >
          <LargeImage picture={picture} />
          {durationSeconds !== null && (
            <Tag className="right-3 bottom-3 short:right-1.5 short:bottom-1.5">
              {formatDuration(durationSeconds)}
            </Tag>
          )}
          {isLive && <Tag className="right-3 bottom-3">Live now</Tag>}
        </Frame>
      </div>
      <div className="min-w-0">
        <h2 className="line-clamp-3 text-xl leading-tight font-bold wrap-anywhere">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{videoFacts(video)}</p>
      </div>
      <IconButton
        name="close"
        label="Close"
        onClick={closePanel}
        className="absolute -top-2 -right-2 size-10 rounded-full not-short:bg-tag not-short:text-tag-foreground not-short:hover:bg-tag/70 short:-top-1.5"
      />
    </section>
  )
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart && addLabel) {
    return (
      <Button variant="default" size="large" disabled={isOff} onClick={() => void add()}>
        {addLabel}
      </Button>
    )
  }
  return (
    <>
      <Button variant="default" size="large" disabled={isOff} onClick={() => void start()}>
        {startLabel}
      </Button>
      {addLabel && (
        <Button
          variant="plain"
          className="min-h-11 px-3"
          aria-label={`Later: ${addLabel}`}
          disabled={isOff}
          onClick={() => void add()}
        >
          Later
        </Button>
      )}
    </>
  )
}
