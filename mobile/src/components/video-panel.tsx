import type { Post, Video } from '@shared/api'
import { listBeside } from '@shared/list-link'
import { formatDuration } from '@shared/format-duration'
import { usualName } from '@shared/preset'
import { useAppStore } from '@shared/ui/app-store'
import { canKeep, keepLink } from '@shared/ui/bot-check'
import { useIsCopiedLink } from '@shared/ui/copied-link'
import { useDownloadButtons, useReadVideo } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/download-store'
import { postTitle } from '@shared/ui/post'
import { useQueueStore } from '@shared/ui/queue-store'
import { STORY_NOTICE } from '@shared/ui/story-notice'
import { canSaveAtOnce, UNTESTED_NOTICE } from '@shared/ui/untested'
import { videoFacts } from '@shared/ui/video-facts'
import { useVideoStore } from '@shared/ui/video-store'
import { useWindowDimensions, View } from 'react-native'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Wrap } from '../ui/layout'
import { SheetRoom, SheetTitle } from '../ui/sheet'
import { Alert, Heading, Status, Text } from '../ui/text'
import { ChoicePanel } from './choice-panel'
import { FailureMessage } from './failure-message'
import { ListPanel } from './list-panel'
import { LiveChoices } from './live-choices'
import { Frame, LargeImage, Tag, useLargePicture } from './picture'
import { BackToResults, closePanel, CloseButton, Footer, Simple } from './panel-parts'
import { PostVideos } from './post-videos'
import { SavedBefore } from './saved-before'
import { SearchPanel } from './search-panel'
import { AddLinksButton, SeveralLinks } from './several-links'
import { Notice } from './notice'
import { VideoOffers } from './video-offers'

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
            <Button variant="default" onPress={saveNow}>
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
      <Text style={{ flexGrow: 1 }}>This video is part of a playlist.</Text>
      <Button isSmall onPress={() => changeLink(list.url, true)}>
        Show the playlist
      </Button>
    </Wrap>
  )
}

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, isLive, isFinished, rest, chosen } = useReadVideo(video, post)
  const choices = useVideoStore()
  return (
    <ChoicePanel
      label={several ? postTitle(several) : 'Video'}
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
              <SheetTitle title={postTitle(several)}>
                <CloseButton />
              </SheetTitle>
              <PostVideos post={several} />
            </>
          ) : (
            <VideoHead video={video} />
          )}
          <BackToResults />
          <PlaylistBeside />
          {isFinished && <VideoOffers video={video} />}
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

function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds, isLive } = video
  const picture = useLargePicture(id, thumbnailUrl)
  const { height } = useWindowDimensions()
  // A phone on its side has room for the choices only beside a small picture.
  const isLow = height < 500
  return (
    <View style={isLow ? { flexDirection: 'row', gap: 12 } : { gap: 12 }}>
      <Frame
        hasPicture={picture.url !== null}
        style={isLow ? { width: 150 } : { maxHeight: height * 0.28 }}
      >
        <LargeImage picture={picture} />
        {durationSeconds !== null && (
          <Tag style={{ right: 8, bottom: 8 }}>{formatDuration(durationSeconds)}</Tag>
        )}
        {isLive && <Tag style={{ right: 8, bottom: 8 }}>Live now</Tag>}
      </Frame>
      <View style={{ flexShrink: 1, flexGrow: 1 }}>
        <Heading style={{ fontSize: 20, lineHeight: 25 }} numberOfLines={3}>
          {title}
        </Heading>
        <Text size="small" tone="muted">
          {videoFacts(video)}
        </Text>
      </View>
      <View style={isLow ? undefined : { position: 'absolute', top: 6, right: 10 }}>
        <CloseButton />
      </View>
    </View>
  )
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart && addLabel) {
    return (
      <Button variant="default" disabled={isOff} onPress={() => void add()}>
        {addLabel}
      </Button>
    )
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {addLabel && (
        <Button disabled={isOff} onPress={() => void add()}>
          {addLabel}
        </Button>
      )}
      <Button
        variant="default"
        style={{ flexGrow: 1 }}
        disabled={isOff}
        onPress={() => void askForNotifications().then(start)}
      >
        {startLabel}
      </Button>
    </View>
  )
}
