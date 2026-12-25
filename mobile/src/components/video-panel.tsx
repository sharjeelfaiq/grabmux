import type { Post, Video } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { qualityName, withContainer } from '@shared/quality'
import { useAppStore } from '@shared/ui/app-store'
import { useIsCopiedLink } from '@shared/ui/copied-link'
import { useDownloadButtons, useReadVideo } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/download-store'
import { postTitle } from '@shared/ui/post'
import { useQueueStore } from '@shared/ui/queue-store'
import { STORY_NOTICE } from '@shared/ui/story-notice'
import { videoFacts } from '@shared/ui/video-facts'
import { useVideoStore } from '@shared/ui/video-store'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Heading, Status, Text } from '../ui/text'
import { ChoicePanel } from './choice-panel'
import { FailureMessage } from './failure-message'
import { PermissionNotice } from './permission-notice'
import { Frame, LargeImage, Tag, useLargePicture } from './picture'
import { PostVideos } from './post-videos'
import { SaveFolderLine } from './save-folder'
import { SavedBefore } from './saved-before'
import { AddLinksButton, SeveralLinks } from './several-links'
import { StoryNotice } from './story-notice'

const close = () => useVideoStore.getState().changeLink('', true)
const CloseButton = () => (
  <Button isSmall onPress={close}>
    Close
  </Button>
)

/** Everything about a pasted link, above the page that stays as it is. */
export function VideoPanel() {
  const { state, readAgain, updateAndRead } = useVideoStore()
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
      if (!state.isUpdating) return <Reading />
      return (
        <Simple title="Updating the download engine">
          <Status tone="muted">Grabmux tests the update, then reads the video again.</Status>
        </Simple>
      )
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
            onAnotherLink={close}
          />
        </Simple>
      )
  }
}

interface SimpleProps {
  title: string
  children: ReactNode
  footer?: ReactNode
}

const Simple = ({ title, children, footer }: SimpleProps) => (
  <Sheet label={title} onClose={close} footer={footer}>
    <SheetTitle title={title}>
      <CloseButton />
    </SheetTitle>
    {children}
  </Sheet>
)

/** Where the file goes, and the step that saves it. */
function Footer({ children }: { children: ReactNode }) {
  const problem = useQueueStore((state) => state.problem)
  return (
    <>
      <PermissionNotice isSmall />
      {problem && <Alert>{problem}</Alert>}
      <SaveFolderLine />
      {children}
    </>
  )
}

function Reading() {
  const link = useVideoStore((state) => state.link)
  const saveLink = useQueueStore((state) => state.saveLink)
  const settings = useAppStore((state) => state.settings)
  const usual =
    settings && qualityName(withContainer(settings.defaultQuality, settings.defaultContainer))
  const saveNow = () => void askForNotifications().then(() => saveLink(link))
  return (
    <Simple
      title="Reading the video's details"
      footer={
        <Footer>
          {/* The user does not have to wait for the details. */}
          <Button variant="default" onPress={saveNow}>
            Save now
          </Button>
        </Footer>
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
      onClose={close}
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
          <CopiedNote />
          {!several && <SavedBefore />}
          {photos && <Text tone="muted">{photos}</Text>}
        </>
      }
      footer={
        <Footer>
          <DownloadButtons />
        </Footer>
      }
    >
      {download.status === 'idle' && download.refusal && <Alert>{download.refusal}</Alert>}
    </ChoicePanel>
  )
}

function VideoHead({ video }: { video: Video }) {
  const { id, title, thumbnailUrl, durationSeconds } = video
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
  if (!canStart) {
    return (
      <Button variant="default" disabled={isOff} onPress={() => void add()}>
        {addLabel}
      </Button>
    )
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Button disabled={isOff} onPress={() => void add()}>
        {addLabel}
      </Button>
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
