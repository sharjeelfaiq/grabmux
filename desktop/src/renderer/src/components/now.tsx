import { useState, type ReactNode } from 'react'
import type { Progress } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { qualityName } from '@shared/quality'
import { Frame, LargeImage, Tag, useLargePicture, useSavedPicture } from '@/components/picture'
import { StopDialog } from '@/components/stop-dialog'
import { Button } from '@/components/ui/button'
import { useDownloadStore, type RunningDownload } from '@shared/ui/download-store'
import { percentOf, percentText, progressText, RESTARTED } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { useRunningNow } from '@shared/ui/running-now'

/** The video that is being saved now, whether from the queue or not. */
export function DownloadingNow() {
  const running = useRunningNow()
  if (!running) return null
  return (
    <section aria-labelledby="now" className="min-w-0 space-y-3.5">
      <h2 id="now" className="text-[22px] leading-tight font-bold">
        Downloading now
      </h2>
      {running.from === 'download' ? (
        <OwnDownload download={running.download} />
      ) : (
        <QueuedDownload key={running.item.id} {...running} />
      )}
    </section>
  )
}

function OwnDownload({ download }: { download: RunningDownload }) {
  const cancel = useDownloadStore((state) => state.cancel)
  const { video, choice, progress, warnings, isStopping } = download
  return (
    <Running
      videoId={video.id}
      small={video.thumbnailUrl}
      title={video.title}
      about={qualityName(choice.quality)}
      seconds={video.durationSeconds}
      progress={progress}
      warnings={warnings}
      isStopping={isStopping}
      hasFiles
      onStop={(keep) => void cancel(keep)}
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
      videoId={videoId}
      small={small}
      title={title}
      about={`${qualityName(quality)}${subtitles ? ' with subtitles' : ''}`}
      seconds={null}
      progress={progress}
      step={jobId ? undefined : 'Getting ready'}
      warnings={[]}
      isStopping={false}
      hasFiles={jobId !== null}
      onStop={(keepPartialFiles) => void cancel({ id, keepPartialFiles })}
    />
  )
}

interface RunningProps {
  videoId: string
  small: string | null
  title: string
  about: string
  seconds: number | null
  progress: Progress | null
  /** In place of what the progress says. */
  step?: string
  warnings: string[]
  isStopping: boolean
  /** Before the download starts there are no files to ask about. */
  hasFiles: boolean
  onStop: (keepPartialFiles: boolean) => void
}

function Running(props: RunningProps) {
  const { title, about, progress, step, warnings, isStopping, hasFiles, onStop } = props
  const [isAsking, setIsAsking] = useState(false)
  return (
    <article aria-label={title}>
      <SavingPicture {...props} />
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-[17px] leading-snug font-bold wrap-anywhere">{title}</h3>
          <p className="text-sm text-muted-foreground tabular-nums">
            {step ?? progressText(progress)}
          </p>
          <p className="text-sm text-muted-foreground">{about}</p>
          {progress?.restarted && (
            <Extra>
              <span role="status">{RESTARTED[progress.restarted]}</span>
            </Extra>
          )}
          {warnings.map((warning) => (
            <Extra key={warning}>{warning}</Extra>
          ))}
        </div>
        <Button
          aria-label={isStopping ? undefined : `Cancel: ${title}`}
          disabled={isStopping}
          onClick={() => (hasFiles ? setIsAsking(true) : onStop(false))}
        >
          {isStopping ? 'Stopping' : 'Cancel'}
        </Button>
      </div>
      {isAsking && (
        <StopDialog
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

const Extra = ({ children }: { children: ReactNode }) => <p className="mt-1 text-sm">{children}</p>

/** The picture gets its colours back from left to right while the video is saved. */
function SavingPicture({ videoId, small, seconds, progress }: RunningProps) {
  const picture = useLargePicture(videoId, small)
  const percent = percentOf(progress)
  const saved = percent ?? 0
  return (
    <Frame hasPicture={picture.url !== null} className="max-h-[46vh] w-full bg-muted">
      <LargeImage picture={picture} className="brightness-[.42] grayscale" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - saved}% 0 0)` }}>
        <LargeImage picture={picture} />
      </div>
      {percent !== null && (
        <div
          aria-hidden
          className="absolute inset-y-0 -ml-0.5 w-1 bg-primary"
          style={{ left: `${saved}%` }}
        />
      )}
      <span
        role="progressbar"
        className="absolute inset-0"
        aria-label="Download"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent === null ? undefined : Math.floor(percent)}
      >
        <Tag className="top-3 left-3 rounded-md px-3 py-0.5 text-2xl leading-8.5">
          {percentText(percent)}
        </Tag>
      </span>
      {seconds !== null && <Tag className="right-3 bottom-3">{formatDuration(seconds)}</Tag>}
    </Frame>
  )
}
