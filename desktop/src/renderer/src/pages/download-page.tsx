import type { QueueState, Video } from '@shared/api'
import { FAILURES } from '@shared/failures'
import { qualityName, withContainer } from '@shared/quality'
import { AppUpdateNotice } from '@/components/app-update'
import { DownloadProgress } from '@/components/download-progress'
import { FailureMessage } from '@/components/failure-message'
import { FinishedDownload } from '@/components/finished-download'
import { FormatPicker } from '@/components/format-picker'
import { LinkField } from '@/components/link-field'
import { OutageTop } from '@/components/outage'
import { PageLayout } from '@/components/page-layout'
import { PermissionNotice } from '@/components/permission-notice'
import { QualityPicker } from '@/components/quality-picker'
import { SaveFolderLine } from '@/components/save-folder'
import { SavedLast } from '@/components/saved-last'
import { AddLinksButton, SeveralLinks } from '@/components/several-links'
import { SubtitlePicker } from '@/components/subtitle-picker'
import { Button } from '@/components/ui/button'
import { UnfinishedDownloads } from '@/components/unfinished-downloads'
import { VideoSummary } from '@/components/video-summary'
import { NOTICE } from '@/lib/notice'
import { estimatedBytes, sizeText } from '@shared/ui/size-text'
import { useAppStore } from '@shared/ui/app-store'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload as Finished,
  type RunningDownload,
} from '@shared/ui/download-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { currentChoice, useVideoStore } from '@shared/ui/video-store'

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
      title={isStart ? 'Save a YouTube video or Short to this PC' : 'Download'}
      titleStyle={isStart ? 'big' : 'hidden'}
      footer={
        !isStart && (
          <>
            <PermissionNotice isSmall />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <SaveFolderLine className="flex-1 basis-48" />
              {status === 'loading' && !video.isUpdating && <SaveNowButton />}
              {status === 'ready' && <DownloadButtons />}
              {status === 'several' && video.found.links.length > 0 && (
                <AddLinksButton links={video.found.links} />
              )}
            </div>
          </>
        )
      }
    >
      {isStart && (
        <p className="mb-4 text-muted-foreground md:mb-6 md:text-[17px]">
          Paste the link of one public video. You see what was found before anything is downloaded.
          Several links, one on each line, go to the queue.
        </p>
      )}
      <LinkField isLarge={isStart} />
      {isStart && <SaveFolderLine className="mt-3" />}
      <Notices />
      {isStart ? (
        <>
          <PermissionNotice />
          <UnfinishedDownloads />
          <SavedLast />
        </>
      ) : (
        <div className="mt-3 md:mt-4">
          <VideoArea />
        </div>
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
    case 'loading':
      return (
        <div role="status" className="md:pt-8">
          <h2 className="font-display text-[26px] leading-[1.1] font-semibold md:text-4xl">
            {state.isUpdating ? 'Updating the download engine' : "Reading the video's details"}
          </h2>
          <p className="mt-3 text-muted-foreground md:text-[17px]">
            {state.isUpdating
              ? 'Grabmux tests the update, then reads the video again.'
              : 'This can take up to half a minute. Wait to choose the quality and subtitles.'}
          </p>
          {!state.isUpdating && <SaveNowHint />}
        </div>
      )
    case 'ready':
      return (
        <div className="space-y-4">
          <VideoSummary video={state.video} size="small" />
          <ChooseQuality video={state.video} />
        </div>
      )
    case 'several':
      return <SeveralLinks found={state.found} />
    case 'failed':
      return (
        <div className="md:pt-8">
          <FailureMessage
            failure={state.failure}
            problem={state.problem}
            onUpdate={() => void updateAndRead(state.failure)}
            onTryAgain={readAgain}
            onReadAgain={readAgain}
            onAnotherLink={() => {
              changeLink('', true)
              document.getElementById('link')?.focus()
            }}
          />
        </div>
      )
  }
}

function ChooseQuality({ video }: { video: Video }) {
  const { quality, chooseQuality } = useVideoStore()
  const download = useDownloadStore((state) => state.download)
  return (
    <>
      {download.status === 'idle' && download.note && <p role="status">{download.note}</p>}
      <QualityPicker video={video} choice={quality} onChange={chooseQuality} />
      <div className="divide-y divide-border rounded-md border border-border bg-card">
        <FormatPicker video={video} />
        <SubtitlePicker key={video.id} tracks={video.subtitles} />
      </div>
      {download.status === 'idle' && download.refusal && (
        <p role="alert" className="text-destructive">
          {download.refusal}
        </p>
      )}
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
      <div className="space-y-6 md:space-y-8">
        {download.status === 'finished' ? (
          <FinishedDownload download={download} />
        ) : (
          <VideoSummary video={download.video} size="medium">
            <p className="text-muted-foreground">
              {qualityName(quality)}, {sizeText(estimatedBytes(download.video, quality))}
            </p>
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
              <p>The unfinished files are kept, so the download can go on from where it stopped.</p>
            )}
            <Button onClick={clear}>Back to the video</Button>
          </>
        )}
      </div>
    </PageLayout>
  )
}

function SaveNowHint() {
  const settings = useAppStore((state) => state.settings)
  if (!settings) return null
  const usual = withContainer(settings.defaultQuality, settings.defaultContainer)
  return (
    <p className="mt-3 md:text-[17px]">
      Or save it now with your usual quality from Settings: {qualityName(usual)}. The title appears
      when it is known.
    </p>
  )
}

/** The user does not have to wait for the details. */
function SaveNowButton() {
  const link = useVideoStore((state) => state.link)
  const saveLink = useQueueStore((state) => state.saveLink)
  return (
    <Button variant="default" onClick={() => void saveLink(link)}>
      Save now
    </Button>
  )
}

/** While something is being downloaded, another video can only wait for its turn. */
function DownloadButtons() {
  const state = useVideoStore((video) => video.state)
  const { download, start } = useDownloadStore()
  const { queue, add } = useQueueStore()
  const isBusy = download.status === 'running' || download.status === 'failed'
  const canStart = !isBusy && !queue?.isRunning
  const video = state.status === 'ready' ? state.video : undefined
  const isOff = !video || download.status === 'starting'
  return (
    <>
      <Button
        variant={canStart ? 'outline' : 'default'}
        disabled={isOff}
        onClick={() => video && void add(video, currentChoice())}
      >
        Add to queue
      </Button>
      {canStart && (
        <Button
          variant="default"
          disabled={isOff}
          onClick={() => video && void start(video, currentChoice())}
        >
          Download
        </Button>
      )}
    </>
  )
}

/** Without waiting videos, the reason for the stop does not matter any more. */
const hasStopped = (queue: QueueState | null) =>
  Boolean(queue?.stop && queue.items.some(({ state }) => state === 'waiting'))

/** What the user should know while choosing a video. */
function Notices() {
  const { download, isAdding, showDownload } = useDownloadStore()
  const { queue, added, problem } = useQueueStore()
  const isEmpty = useVideoStore(({ state }) => state.status === 'empty')
  const openPage = useAppStore((state) => state.openPage)
  const showQueue = { button: 'Show queue', open: () => openPage('queue') }
  const notices: { text: string; button: string; open: () => void }[] = []
  if (isAdding && 'video' in download) {
    const { title } = download.video
    const text = {
      running: `Downloading: ${title}`,
      finished: `Saved and checked: ${title}`,
      failed: `Not saved: ${title}`,
    }[download.status]
    notices.push({ text, button: 'Show download', open: showDownload })
  }
  if (queue?.stop && hasStopped(queue)) {
    const text = `The queue stopped: ${FAILURES[queue.stop.failure.kind].title}`
    notices.push({ text, ...showQueue })
  }
  return (
    <>
      <OutageTop />
      <AppUpdateNotice />
      {isEmpty && added && (
        <div className={NOTICE}>
          <p role="status" className="line-clamp-2 min-w-0 flex-1 basis-60 wrap-anywhere">
            Added to the queue: {added}
          </p>
          {/* A stopped queue already has this button below. */}
          {!hasStopped(queue) && <Button onClick={showQueue.open}>{showQueue.button}</Button>}
        </div>
      )}
      {notices.map(({ text, button, open }) => (
        <section key={button} aria-label={button} className={NOTICE}>
          <p className="line-clamp-2 min-w-0 flex-1 basis-60 wrap-anywhere">{text}</p>
          <Button onClick={open}>{button}</Button>
        </section>
      ))}
      {problem && (
        <p role="alert" className="mt-4 text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}
