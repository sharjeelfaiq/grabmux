import type { ReactNode } from 'react'
import type { Video } from '@shared/api'
import { AppUpdateNotice } from '@/components/app-update'
import { DownloadProgress } from '@/components/download-progress'
import { FailureMessage } from '@/components/failure-message'
import { FinishedDownload } from '@/components/finished-download'
import { LinkField } from '@/components/link-field'
import { PageLayout } from '@/components/page-layout'
import { PermissionNotice } from '@/components/permission-notice'
import { QualityPicker } from '@/components/quality-picker'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { VideoSummary } from '@/components/video-summary'
import {
  useDownloadStore,
  type FailedDownload,
  type FinishedDownload as Finished,
  type RunningDownload,
} from '@/store/download-store'
import { useVideoStore } from '@/store/video-store'

export function DownloadPage() {
  const download = useDownloadStore((state) => state.download)
  if (download.status !== 'idle' && download.status !== 'starting') {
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
          <DownloadButton />
        </>
      }
    >
      <PermissionNotice />
      <AppUpdateNotice />
      <LinkField />
      <div className="mt-4 md:mt-6">
        <VideoArea />
      </div>
    </PageLayout>
  )
}

function VideoArea() {
  const { state, changeLink, readAgain, updateAndRead } = useVideoStore()
  switch (state.status) {
    case 'empty':
      return (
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
        <div className="space-y-4 md:space-y-6">
          <VideoSummary video={state.video} />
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
              onTryAgain={() => void start(download.video, download.quality)}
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

function DownloadButton() {
  const { state, quality } = useVideoStore()
  const { download, start } = useDownloadStore()
  const isBusy = download.status === 'starting'
  const video = state.status === 'ready' ? state.video : undefined
  return (
    <Button
      variant="default"
      disabled={!video || isBusy}
      onClick={() => video && void start(video, quality)}
    >
      Download
    </Button>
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
