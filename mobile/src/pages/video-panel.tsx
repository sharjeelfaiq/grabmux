import type { Post, Video } from '@shared/api'
import { canKeep, keepLink } from '@shared/ui/sign-in/bot-check'
import { useReadVideo } from '@shared/ui/download-page'
import { STORY_NOTICE } from '@shared/ui/sites/story-notice'
import { UNTESTED_NOTICE } from '@shared/ui/sites/untested'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useIsTextStep } from '@shared/ui/text/video-text-store'
import { SheetTitle } from '../ui/above/sheet'
import { SheetRoom } from '../ui/above/sheet-room'
import { Text } from '../ui/text'
import { ChoicePanel } from '../features/video/choice-panel'
import { FailureMessage } from '../features/problems/failure-message'
import { ListPanel } from '../features/lists/list-panel'
import { LiveChoices } from '../features/live/live-choices'
import { closePanel, Footer, Simple } from '../features/video/panel-parts'
import { PostVideos } from '../features/sites/post-videos'
import { SearchPanel } from '../features/search/search-panel'
import { AddLinksButton, SeveralLinks } from '../features/sites/several-links'
import { Notice } from '../features/video/notice'
import { OfferPart, VideoOffers } from '../features/video/video-offers'
import { TextStep } from '../features/text/video-text'
import { DownloadButtons, DownloadRefusal } from './download-buttons'
import { ReadingPanel } from './reading-panel'
import { useIsShared } from './share/share-store'
import { CopiedNote, KnownBefore, useIsLow, VideoHead } from './video-head'

/** Everything about a pasted link, above the page that stays as it is. */
export function VideoPanel() {
  const isOpen = useVideoStore(
    ({ state: { status } }) => status !== 'empty' && status !== 'rejected',
  )
  // Then it is shown above the other app.
  const isShared = useIsShared()
  return (
    isOpen &&
    !isShared && (
      <SheetRoom>
        <LinkSheet />
      </SheetRoom>
    )
  )
}

function LinkSheet() {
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

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, isLive, isFinished, label, rest, chosen } = useReadVideo(video, post)
  const choices = useVideoStore()
  const isLow = useIsLow()
  return (
    <ChoicePanel
      hasTopPicture={several === null && !isLow}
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
              <SheetTitle title={label} onClose={closePanel} />
              <PostVideos post={several} />
            </>
          ) : (
            <VideoHead video={video} />
          )}
          <KnownBefore hasFile={isFinished} />
          {isFinished && !video.isPhoto && <OfferPart video={video} />}
          {rest && <Text tone="muted">{rest}</Text>}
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
