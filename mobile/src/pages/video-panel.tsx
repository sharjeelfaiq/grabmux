import type { Post, Video } from '@shared/api'
import { listBeside } from '@shared/facts/lists/list-link'
import { formatDuration } from '@shared/common/format-duration'
import { usualName } from '@shared/facts/video/preset'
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
import { useWindowDimensions, View } from 'react-native'
import { askForNotifications } from '../features/app/notification-permission'
import { Button } from '../ui/button'
import { Wrap } from '../ui/layout'
import { CloseOnPicture, IconButton } from '../ui/icon'
import { TopPicture } from '../ui/above/pull-line'
import { SHEET_WIDTH, SheetRoom, SheetTitle } from '../ui/above/sheet'
import { Alert, Heading, Status, Text } from '../ui/text'
import { ChoicePanel } from '../features/video/choice-panel'
import { FailureMessage } from '../features/problems/failure-message'
import { ListPanel } from '../features/lists/list-panel'
import { LiveChoices } from '../features/live/live-choices'
import { Frame, LargeImage, Tag, useLargePicture } from '../ui/picture'
import { BackToResults, closePanel, Footer, Simple } from '../features/video/panel-parts'
import { PostVideos } from '../features/sites/post-videos'
import { SavedBefore } from '../features/saved/saved-before'
import { useTravelPlace } from '../features/downloads/travelling-picture'
import { SearchPanel } from '../features/search/search-panel'
import { AddLinksButton, SeveralLinks } from '../features/sites/several-links'
import { Notice } from '../features/video/notice'
import { VideoOffers } from '../features/video/video-offers'
import { TextStep } from '../features/text/video-text'

/** Everything about a pasted link, above the page that stays as it is. */
export function VideoPanel() {
  const isOpen = useVideoStore(
    ({ state: { status } }) => status !== 'empty' && status !== 'rejected',
  )
  return (
    isOpen && (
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
      if (!state.isUpdating) return <Reading />
      return (
        <Simple title="Updating the download engine" isWaiting>
          <Status tone="muted">Grabmux tests the update, then reads the video again.</Status>
        </Simple>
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
  const saveNow = () => void askForNotifications().then(() => saveLink(link))
  return (
    <Simple
      title="Reading the video's details"
      isWaiting
      footer={
        canSave && (
          <Footer>
            {/* The user does not have to wait for the details. */}
            <Button variant="default" isLarge onPress={saveNow}>
              Save now
            </Button>
          </Footer>
        )
      }
    >
      <Status tone="muted">
        This can take up to half a minute on a phone. Wait to choose the quality and subtitles.
      </Status>
      {usual && (
        <Text>
          Or save it now with your usual quality from Settings: {usual}. The title appears when it
          is known.
        </Text>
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
    <Text size="small" tone="muted">
      This is the link that you copied. You can switch this off in Settings.
    </Text>
  )
}

/** The video was opened inside a playlist. */
function PlaylistBeside() {
  const { link, changeLink } = useVideoStore()
  const list = listBeside(link)
  if (!list) return null
  return (
    <Wrap>
      <Text style={{ flex: 1 }}>This video is part of a playlist.</Text>
      <Button variant="plain" onPress={() => changeLink(list.url, true)}>
        Show the playlist
      </Button>
    </Wrap>
  )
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
          <BackToResults />
          <PlaylistBeside />
          {isFinished && !video.isPhoto && <VideoOffers video={video} />}
          <CopiedNote />
          {isFinished && <SavedBefore />}
          {rest && <Text tone="muted">{rest}</Text>}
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

/** Beside the button that was pressed, because the choices can be longer than the screen. */
function DownloadRefusal() {
  const { download } = useDownloadStore()
  return download.status === 'idle' && download.refusal ? <Alert>{download.refusal}</Alert> : null
}

/** A phone on its side has room for the choices only beside a small picture. */
const useIsLow = () => useWindowDimensions().height < 500

function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds, isLive } = video
  const picture = useLargePicture(id, thumbnailUrl)
  const { view } = useTravelPlace(id, 'panel', picture.url)
  const { width, height } = useWindowDimensions()
  const room = Math.min(width, SHEET_WIDTH)
  const isLow = useIsLow()
  const about = (
    <View style={{ flexShrink: 1, flexGrow: 1 }}>
      <Heading numberOfLines={3}>{title}</Heading>
      <Text size="small" tone="muted">
        {videoFacts(video)}
      </Text>
    </View>
  )
  const frame = (
    <Frame
      ref={view}
      hasPicture={picture.url !== null}
      style={
        isLow ? { width: 150 } : { height: Math.min((room * 9) / 16, height * 0.3), ...TO_EDGE }
      }
    >
      <LargeImage picture={picture} />
      {durationSeconds !== null && (
        <Tag style={{ right: 12, bottom: 10 }}>{formatDuration(durationSeconds)}</Tag>
      )}
      {isLive && <Tag style={{ right: 12, bottom: 10 }}>Live now</Tag>}
      {!isLow && <CloseOnPicture onPress={closePanel} />}
    </Frame>
  )
  if (!isLow) {
    return (
      <View style={{ gap: 14 }}>
        <TopPicture>{frame}</TopPicture>
        {about}
      </View>
    )
  }
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {frame}
      {about}
      <IconButton name="close" label="Close" onPress={closePanel} style={{ marginRight: -12 }} />
    </View>
  )
}

/** The corners of the sheet are enough. */
const TO_EDGE = { aspectRatio: undefined, borderRadius: 0 }

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart && addLabel) {
    return (
      <Button variant="default" isLarge disabled={isOff} onPress={() => void add()}>
        {addLabel}
      </Button>
    )
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Button
        variant="default"
        isLarge
        style={{ flex: 1 }}
        disabled={isOff}
        onPress={() => void askForNotifications().then(start)}
      >
        {startLabel}
      </Button>
      {addLabel && (
        <Button
          variant="plain"
          accessibilityLabel={`Later: ${addLabel}`}
          disabled={isOff}
          onPress={() => void add()}
        >
          Later
        </Button>
      )}
    </View>
  )
}
