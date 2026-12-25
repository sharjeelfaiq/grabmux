import type { Post, Video } from '@shared/api'
import { ALL_SITES } from '@shared/sites'
import { qualityName, withContainer } from '@shared/quality'
import { useAppStore } from '@shared/ui/app-store'
import { useDownloadButtons, useNotices, useReadVideo } from '@shared/ui/download-page'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload as Finished,
  type RunningDownload,
} from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { estimatedBytes, sizeText } from '@shared/ui/size-text'
import { useVideoStore } from '@shared/ui/video-store'
import { AppUpdateNotice } from '../components/app-update'
import { DownloadProgress } from '../components/download-progress'
import { FailureMessage } from '../components/failure-message'
import { FinishedDownload } from '../components/finished-download'
import { FormatPicker } from '../components/format-picker'
import { LinkField } from '../components/link-field'
import { Notice } from '../components/notice'
import { OutageTop } from '../components/outage'
import { PageLayout } from '../components/page-layout'
import { PermissionNotice } from '../components/permission-notice'
import { PostVideos } from '../components/post-videos'
import { QualityPicker } from '../components/quality-picker'
import { SaveFolderLine } from '../components/save-folder'
import { SavedBefore } from '../components/saved-before'
import { SavedLast } from '../components/saved-last'
import { AddLinksButton, SeveralLinks } from '../components/several-links'
import { StoryNotice } from '../components/story-notice'
import { SubtitlePicker } from '../components/subtitle-picker'
import { UnfinishedDownloads } from '../components/unfinished-downloads'
import { VideoSummary } from '../components/video-summary'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { Card, Lines, Stack, Wrap } from '../ui/layout'
import { Alert, Heading, Status, Text } from '../ui/text'

export function DownloadPage() {
  const { download, isAdding } = useDownloadStore()
  const video = useVideoStore(({ state }) => state)
  const { status } = video
  if (download.status !== 'idle' && download.status !== 'starting' && !isAdding) {
    return <CurrentDownload download={download} />
  }
  const isStart = status === 'empty' || status === 'rejected'
  return (
    <PageLayout
      title={isStart ? 'Save a video to this phone' : 'Download'}
      titleStyle={isStart ? 'big' : 'hidden'}
      footer={
        !isStart && (
          <>
            <PermissionNotice isSmall />
            <SaveFolderLine />
            {status === 'loading' && !video.isUpdating && <SaveNowButton />}
            {status === 'ready' && <DownloadButtons />}
            {status === 'several' && video.found.links.length > 0 && (
              <AddLinksButton links={video.found.links} />
            )}
          </>
        )
      }
    >
      {isStart && (
        <Text tone="muted" style={{ marginBottom: 16 }}>
          Paste the link of one public video from {ALL_SITES}. You see what was found before
          anything is downloaded. Several links, one on each line, go to the queue.
        </Text>
      )}
      <LinkField isLarge={isStart} />
      {isStart && <SaveFolderLine />}
      <Notices />
      {isStart ? (
        <>
          <PermissionNotice />
          <UnfinishedDownloads />
          <SavedLast />
        </>
      ) : (
        <Stack style={{ marginTop: 16 }}>
          <VideoArea />
        </Stack>
      )}
    </PageLayout>
  )
}

function VideoArea() {
  const { state, changeLink, readAgain, updateAndRead } = useVideoStore()
  switch (state.status) {
    case 'empty':
    case 'rejected':
      return null
    case 'before-story':
      return <StoryNotice />
    case 'loading':
      return (
        <Stack>
          <Heading accessibilityLiveRegion="polite">
            {state.isUpdating ? 'Updating the download engine' : "Reading the video's details"}
          </Heading>
          <Text tone="muted">
            {state.isUpdating
              ? 'Grabmux tests the update, then reads the video again.'
              : 'This can take up to half a minute on a phone. Wait to choose the quality and subtitles.'}
          </Text>
          {!state.isUpdating && <SaveNowHint />}
          {!state.isUpdating && <SavedBefore />}
        </Stack>
      )
    case 'ready':
      return (
        <Stack gap={16}>
          <ReadyVideo video={state.video} post={state.post} />
        </Stack>
      )
    case 'several':
      return <SeveralLinks found={state.found} />
    case 'failed':
      return (
        <FailureMessage
          failure={state.failure}
          problem={state.problem}
          onUpdate={() => void updateAndRead(state.failure)}
          onTryAgain={readAgain}
          onReadAgain={readAgain}
          onAnotherLink={() => changeLink('', true)}
        />
      )
  }
}

function ReadyVideo({ video, post }: { video: Video; post?: Post }) {
  const { several, photos, chosen } = useReadVideo(video, post)
  return (
    <>
      {several ? <PostVideos post={several} /> : <VideoSummary video={video} size="small" />}
      {!several && <SavedBefore />}
      {photos && <Text tone="muted">{photos}</Text>}
      <ChooseQuality video={chosen} isSeveral={several !== null} />
    </>
  )
}

function ChooseQuality({ video, isSeveral }: { video: Video; isSeveral: boolean }) {
  const choices = useVideoStore()
  const download = useDownloadStore((state) => state.download)
  return (
    <>
      {download.status === 'idle' && download.note && <Status>{download.note}</Status>}
      {download.status === 'idle' && download.refusal && <Alert>{download.refusal}</Alert>}
      <QualityPicker video={video} choice={choices.quality} onChange={choices.chooseQuality} />
      <Card>
        <Lines>
          {[
            <FormatPicker key="format" video={video} choices={choices} />,
            !isSeveral && (
              <SubtitlePicker
                key={`subtitles-${video.id}`}
                tracks={video.subtitles}
                choices={choices}
              />
            ),
          ]}
        </Lines>
      </Card>
    </>
  )
}

/** Replaces the page while there is a download to follow. */
function CurrentDownload({ download }: { download: RunningDownload | Finished | FailedDownload }) {
  const { start, clear, mergeAgain, deleteFiles } = useDownloadStore()
  const { changeLink, readAgain, updateAndRead } = useVideoStore()
  const { quality } = download.choice
  return (
    <PageLayout
      title={download.status === 'running' ? 'Downloading' : 'Download'}
      titleStyle={download.status === 'running' ? 'normal' : 'hidden'}
    >
      <Stack gap={20}>
        {download.status === 'finished' ? (
          <FinishedDownload download={download} />
        ) : (
          <VideoSummary video={download.video} size="small">
            <Text tone="muted">
              {qualityName(quality)}, {sizeText(estimatedBytes(download.video, quality))}
            </Text>
          </VideoSummary>
        )}
        {download.status === 'running' && <DownloadProgress download={download} />}
        {download.status === 'failed' && (
          <>
            <FailureMessage
              failure={download.failure}
              onUpdate={() => {
                clear()
                void updateAndRead(download.failure)
              }}
              onTryAgain={() => void start(download.video, download.choice)}
              onReadAgain={() => {
                clear()
                readAgain()
              }}
              onAnotherLink={() => {
                clear()
                changeLink('', true)
              }}
              onMergeAgain={download.canMergeAgain ? () => void mergeAgain() : undefined}
              onDeleteFiles={download.canMergeAgain ? () => void deleteFiles() : undefined}
            />
            {download.canResume && (
              <Text>
                The unfinished files are kept, so the download can go on from where it stopped.
              </Text>
            )}
            <Button style={{ alignSelf: 'flex-start' }} onPress={clear}>
              Back to the video
            </Button>
          </>
        )}
      </Stack>
    </PageLayout>
  )
}

function SaveNowHint() {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  const usual = withContainer(settings.defaultQuality, settings.defaultContainer)
  return (
    <Text>
      Or save it now with your usual quality from Settings: {qualityName(usual)}. The title appears
      when it is known.
    </Text>
  )
}

/** The user does not have to wait for the details. */
function SaveNowButton() {
  const link = useVideoStore((state) => state.link)
  const saveLink = useQueueStore((state) => state.saveLink)
  return (
    <Button variant="default" onPress={() => void askForNotifications().then(() => saveLink(link))}>
      Save now
    </Button>
  )
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  return (
    <Wrap>
      <Button
        variant={canStart ? 'outline' : 'default'}
        style={{ flexGrow: 1 }}
        disabled={isOff}
        onPress={() => void add()}
      >
        {addLabel}
      </Button>
      {canStart && (
        <Button
          variant="default"
          style={{ flexGrow: 1 }}
          disabled={isOff}
          onPress={() => void askForNotifications().then(start)}
        >
          {startLabel}
        </Button>
      )}
    </Wrap>
  )
}

/** What the user should know while choosing a video. */
function Notices() {
  const { added, showQueue, notices, problem } = useNotices()
  return (
    <>
      <OutageTop />
      <AppUpdateNotice />
      {added && (
        <Notice
          // A stopped queue already has this button below.
          action={showQueue && <Button onPress={showQueue.open}>{showQueue.button}</Button>}
        >
          <Status numberOfLines={2}>{added}</Status>
        </Notice>
      )}
      {notices.map(({ text, button, open }) => (
        <Notice key={button} action={<Button onPress={open}>{button}</Button>}>
          <Text numberOfLines={2}>{text}</Text>
        </Notice>
      ))}
      {problem && <Alert style={{ marginTop: 16 }}>{problem}</Alert>}
    </>
  )
}
