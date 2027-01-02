import type { Post, Video } from '@shared/api'
import { ChoicePanel } from '../features/video/choice-panel'
import { FailureMessage } from '@/features/problems/failure-message'
import { ListPanel } from '@/features/lists/list-panel'
import { LiveChoices } from '@/features/live/live-choices'
import { closePanel, Footer, Simple } from '../features/video/panel-parts'
import { PostVideos } from '@/features/sites/post-videos'
import { SearchPanel } from '@/features/search/search-panel'
import { AddLinksButton, SeveralLinks } from '@/features/sites/several-links'
import { Notice } from '../features/video/notice'
import { OfferPart, VideoOffers } from '../features/video/video-offers'
import { TextStep } from '@/features/text/video-text'
import { Button } from '@/ui/button'
import { canKeep, keepLink } from '@shared/ui/sign-in/bot-check'
import { useDownloadButtons, useReadVideo } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { reportParts } from '@shared/ui/problems/failure-step'
import { STORY_NOTICE } from '@shared/ui/sites/story-notice'
import { UNTESTED_NOTICE } from '@shared/ui/sites/untested'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useIsTextStep } from '@shared/ui/text/video-text-store'
import { ReadingPanel } from './reading-panel'
import { CopiedNote, KnownBefore, VideoHead } from './video-head'
import { Alert } from '@/ui/notice'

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
      return <ReadingPanel isUpdating={state.isUpdating === true} />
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
        <Simple title={reportParts(state.failure).title}>
          <CopiedNote />
          <FailureMessage
            isInPanel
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

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, isLive, isFinished, label, rest, chosen } = useReadVideo(video, post)
  const choices = useVideoStore()
  return (
    <ChoicePanel
      title={label}
      video={chosen}
      choices={choices}
      isGeneral={several !== null}
      hasSubtitles={isFinished}
      hasSeveralParts
      onClose={closePanel}
      head={!several && <VideoHead video={video} />}
      about={
        <>
          {several && <PostVideos post={several} />}
          <KnownBefore hasFile={isFinished} />
          {isFinished && !video.isPhoto && <OfferPart video={video} />}
          {rest && <p className="text-muted-foreground">{rest}</p>}
        </>
      }
      offers={isFinished && <VideoOffers video={video} />}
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
  return <Alert>{download.refusal}</Alert>
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, pressed, news, start, add, startLabel, addLabel } = useDownloadButtons()
  const main = { variant: 'default', size: 'large', disabled: isOff } as const
  const said = (
    <span role="status" className="sr-only">
      {news}
    </span>
  )
  if (!canStart && addLabel) {
    return (
      <>
        <Button {...main} aria-busy={pressed === 'add'} onClick={() => void add()}>
          {addLabel}
        </Button>
        {said}
      </>
    )
  }
  return (
    <>
      <Button {...main} aria-busy={pressed === 'start'} onClick={() => void start()}>
        {startLabel}
      </Button>
      {addLabel && (
        <Button
          variant="plain"
          className="min-h-12 px-4"
          aria-label={`Later: ${addLabel}`}
          disabled={isOff}
          aria-busy={pressed === 'add'}
          onClick={() => void add()}
        >
          Later
        </Button>
      )}
      {said}
    </>
  )
}
