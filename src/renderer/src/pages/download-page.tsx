import type { ReactNode } from 'react'
import type { QueueState, Video } from '@shared/api'
import { FAILURES } from '@shared/failures'
import { AppUpdateNotice } from '@/components/app-update'
import { DownloadProgress } from '@/components/download-progress'
import { FailureMessage } from '@/components/failure-message'
import { FinishedDownload } from '@/components/finished-download'
import { FormatPicker } from '@/components/format-picker'
import { LinkField } from '@/components/link-field'
import { PageLayout } from '@/components/page-layout'
import { PermissionNotice } from '@/components/permission-notice'
import { QualityPicker } from '@/components/quality-picker'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { SubtitlePicker } from '@/components/subtitle-picker'
import { Button } from '@/components/ui/button'
import { UnfinishedDownloads } from '@/components/unfinished-downloads'
import { VideoSummary } from '@/components/video-summary'
import { useAppStore } from '@/store/app-store'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload as Finished,
  type RunningDownload,
} from '@/store/download-store'
import { useQueueStore } from '@/store/queue-store'
import { currentChoice, useVideoStore } from '@/store/video-store'

export function DownloadPage() {
  const { download, isAdding } = useDownloadStore()
  const isEmpty = useVideoStore(({ state }) => state.status === 'empty')
  if (download.status !== 'idle' && download.status !== 'starting' && !isAdding) {
    return <CurrentDownload download={download} />
  }
  return (
    <PageLayout
      title="Download"
      footer={
        <>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-muted-foreground">Save to</p>
            <SaveFolderPath />
          </div>
          <ChangeFolderButton />
          <DownloadButtons />
        </>
      }
    >
      <PermissionNotice />
      <AppUpdateNotice />
      <CurrentWork />
      <LinkField />
      <div className="mt-4">
        <VideoArea />
        {isEmpty && <UnfinishedDownloads />}
      </div>
    </PageLayout>
  )
}

function VideoArea() {
  const { state, changeLink, readAgain, updateAndRead } = useVideoStore()
  const { added, queue } = useQueueStore()
  const isStopped = hasStopped(queue)
  const openPage = useAppStore((app) => app.openPage)
  switch (state.status) {
    case 'empty':
      return added ? (
        <div className="space-y-3">
          <p role="status" className="wrap-anywhere">
            Added to the queue: {added}
          </p>
          {/* A stopped queue already has this button above. */}
          {!isStopped && <Button onClick={() => openPage('queue')}>Show queue</Button>}
        </div>
      ) : (
        <Intro title="Save a YouTube video or Short to this PC">
          <p>
            Paste the link of one public video above. Grabmux shows what it found before it
            downloads anything.
          </p>
        </Intro>
      )
    case 'rejected':
      return null
    case 'loading':
      return (
        <div role="status">
          <Intro
            title={
              state.isUpdating ? 'Updating the download engine' : "Reading the video's details"
            }
          >
            <p className="text-muted-foreground">
              {state.isUpdating
                ? 'Grabmux tests the update, then reads the video again.'
                : 'This can take a few seconds.'}
            </p>
          </Intro>
        </div>
      )
    case 'ready':
      return (
        <div className="space-y-4">
          <VideoSummary video={state.video} isSmall />
          <ChooseQuality video={state.video} />
        </div>
      )
    case 'failed':
      return (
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
        <FormatPicker />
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
  return (
    <PageLayout title="Download">
      <div className="space-y-6 md:space-y-8">
        <VideoSummary video={download.video} />
        {download.status === 'running' && <DownloadProgress download={download} />}
        {download.status === 'finished' && <FinishedDownload download={download} />}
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

/** What goes on elsewhere while the user chooses another video. */
function CurrentWork() {
  const { download, isAdding, showDownload } = useDownloadStore()
  const { queue, problem } = useQueueStore()
  const openPage = useAppStore((state) => state.openPage)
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
    notices.push({ text, button: 'Show queue', open: () => openPage('queue') })
  }
  return (
    <>
      {notices.map(({ text, button, open }) => (
        <section
          key={button}
          aria-label={button}
          className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border pb-4"
        >
          <p className="line-clamp-2 min-w-0 flex-1 basis-60 wrap-anywhere">{text}</p>
          <Button onClick={open}>{button}</Button>
        </section>
      ))}
      {problem && (
        <p role="alert" className="mb-4 text-destructive">
          {problem}
        </p>
      )}
    </>
  )
}

function Intro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-[56ch] space-y-3 md:pt-8">
      <h2 className="font-display text-[26px] leading-tight font-semibold text-balance">{title}</h2>
      {children}
    </div>
  )
}
