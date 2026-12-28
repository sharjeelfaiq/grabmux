import { useState, type ReactNode } from 'react'
import type { Progress } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { formatDuration } from '@shared/common/format-duration'
import { nameWithSubtitles, qualityName } from '@shared/facts/video/quality'
import { speedText } from '@shared/facts/downloads/speed-limit'
import { Frame, LargeImage, Tag, useLargePicture, useSavedPicture } from '@/ui/picture'
import { DiscardDialog, StopDialog } from './stop-dialog'
import { Button } from '@/ui/button'
import { useGlide } from '@/ui/progress'
import {
  titleOf,
  useDownloadStore,
  type RunningDownload,
} from '@shared/ui/downloads/download-store'
import {
  amountText,
  percentOf,
  progressText,
  RESTARTED,
  timeText,
} from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import {
  canFinish,
  liftSpeedLimit,
  useRunningNow,
  type RunningCard,
} from '@shared/ui/downloads/running-now'

/** The video that is being saved now, whether from the queue or not. */
export function DownloadingNow() {
  const running = useRunningNow()
  if (!running) return null
  return (
    <section aria-label={running.isLive ? 'Recording now' : 'Downloading now'} className="min-w-0">
      {running.from === 'download' ? (
        <OwnDownload download={running.download} />
      ) : (
        <QueuedDownload key={running.item.id} {...running} />
      )}
    </section>
  )
}

function OwnDownload({ download }: { download: RunningDownload }) {
  const { cancel, finishRecording } = useDownloadStore()
  const { video, choice, progress, warnings, isStopping } = download
  // The download can be quicker than the picture, which most sites give only to Grabmux itself.
  const saved = useSavedPicture(video.thumbnailUrl ? null : video.id)
  return (
    <Running
      jobId={download.jobId}
      videoId={video.id}
      small={video.thumbnailUrl ?? saved}
      title={titleOf(download)}
      about={qualityName(choice.quality)}
      seconds={video.durationSeconds}
      progress={progress}
      warnings={warnings}
      isStopping={isStopping}
      hasFiles
      onStop={(keep) => void cancel(keep)}
      onFinish={video.isLive && (() => void finishRecording())}
    />
  )
}

type Queued = Extract<ReturnType<typeof useRunningNow>, { from: 'queue' }>

function QueuedDownload({ item, progress }: Queued) {
  const cancel = useQueueStore((state) => state.cancel)
  const small = useSavedPicture(item.videoId)
  const { id, videoId, title, quality, subtitles, jobId } = item
  return (
    <Running
      jobId={jobId}
      videoId={videoId}
      small={small}
      title={title}
      about={nameWithSubtitles(quality, subtitles !== undefined)}
      seconds={null}
      progress={progress}
      step={jobId ? undefined : 'Getting ready'}
      hasFiles={jobId !== null}
      onStop={(keepPartialFiles) => void cancel({ id, keepPartialFiles })}
    />
  )
}

function Running(props: RunningCard) {
  const { title, about, progress, step, warnings, isStopping, hasFiles, onStop, onFinish } = props
  const { jobId } = props
  const Asking = onFinish ? DiscardDialog : StopDialog
  const [isAsking, setIsAsking] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  return (
    <article aria-label={title}>
      <SavingPicture {...props} />
      <div className="mt-4 flex items-start justify-between gap-6">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-lg leading-snug font-bold wrap-anywhere">{title}</h3>
          <p className="text-muted-foreground tabular-nums">
            {isStopping ? 'Stopping' : (step ?? leftText(progress))}
          </p>
        </div>
        {percentOf(progress) !== null && (
          <p aria-hidden className="shrink-0 text-[40px] leading-11 font-bold tabular-nums">
            {amountText(progress)}
          </p>
        )}
      </div>
      <div className="mt-2 -ml-2 flex flex-wrap items-center">
        {canFinish(props) && (
          <Button variant="default" className="mr-2 ml-2" onClick={onFinish}>
            Stop and save
          </Button>
        )}
        <Button
          variant="plain"
          aria-label={isStopping ? undefined : `Cancel: ${title}`}
          disabled={isStopping}
          onClick={() => (hasFiles ? setIsAsking(true) : onStop(false))}
        >
          {isStopping ? 'Stopping' : 'Cancel'}
        </Button>
        <Button variant="plain" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Less' : 'Details'}
        </Button>
      </div>
      {isOpen && (
        <div className="unfolds text-sm text-muted-foreground tabular-nums">
          <p>{step ?? progressText(progress)}</p>
          <p>{about}</p>
        </div>
      )}
      {progress?.speedLimit && jobId && (
        <Extra>
          Limited to {speedText(progress.speedLimit)}.{' '}
          <Button variant="link" className="min-h-0 py-0" onClick={() => liftSpeedLimit(jobId)}>
            No limit for this one
          </Button>
        </Extra>
      )}
      {progress?.restarted && (
        <Extra>
          <span role="status">{RESTARTED[progress.restarted]}</span>
        </Extra>
      )}
      {warnings?.map((warning) => (
        <Extra key={warning}>{warning}</Extra>
      ))}
      {isAsking && (
        <Asking
          onClose={() => setIsAsking(false)}
          onStop={(keepPartialFiles) => {
            setIsAsking(false)
            onStop(keepPartialFiles)
          }}
        />
      )}
    </article>
  )
}

/** How long it takes, and how fast it is. */
function leftText(progress: Progress | null): string {
  const text = timeText(progress)
  const hasTime = progress && !progress.retry && !progress.recorded && progress.bytesPerSecond
  return hasTime ? `${text}, ${formatBytes(progress.bytesPerSecond!)} per second` : text
}

const Extra = ({ children }: { children: ReactNode }) => <p className="mt-1 text-sm">{children}</p>

/** The picture gets its colours back from left to right while the video is saved. */
function SavingPicture({ videoId, small, seconds, progress }: RunningCard) {
  const picture = useLargePicture(videoId, small)
  const percent = percentOf(progress)
  // Of a stream, everything so far is there.
  const { cover, content } = useGlide(progress?.recorded ? 100 : (percent ?? 0))
  return (
    <Frame
      hasPicture={picture.url !== null}
      travels={{ videoId, kind: 'now' }}
      className="max-h-[52vh] w-full bg-muted"
    >
      <LargeImage picture={picture} className="brightness-[.42] grayscale" />
      <div className="absolute inset-0 overflow-hidden" style={cover}>
        <div className="absolute inset-0" style={content}>
          <LargeImage picture={picture} />
        </div>
      </div>
      {percent !== null && (
        <div aria-hidden className="absolute inset-0" style={cover}>
          <div className="absolute inset-y-0 -right-0.5 w-1 bg-primary" />
        </div>
      )}
      <span
        role="progressbar"
        className="absolute inset-0"
        aria-label="Download"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent === null ? undefined : Math.floor(percent)}
        aria-valuetext={percent === null ? amountText(progress) : undefined}
      >
        {percent === null && (
          <Tag className="top-3 left-3 rounded-md px-3 py-0.5 text-2xl leading-8.5">
            {amountText(progress)}
          </Tag>
        )}
      </span>
      {seconds !== null && <Tag className="right-3 bottom-3">{formatDuration(seconds)}</Tag>}
    </Frame>
  )
}
