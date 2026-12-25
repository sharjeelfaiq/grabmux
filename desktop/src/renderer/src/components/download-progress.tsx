import { useState } from 'react'
import type { Progress, RestartReason } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { formatTimeLeft } from '@shared/format-time-left'
import { JoiningLines } from '@/components/joining-lines'
import { StopDialog } from '@/components/stop-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useDownloadStore, type RunningDownload } from '@shared/ui/download-store'

export const RESTARTED: Record<RestartReason, string> = {
  changed:
    'YouTube has changed the streams of this video since the last attempt, so the download started again.',
  damaged: 'The unfinished files were damaged, so the download started again.',
}

export function DownloadProgress({ download }: { download: RunningDownload }) {
  const { progress, warnings, isStopping, choice } = download
  const { cancel, addAnother } = useDownloadStore()
  const [isAsking, setIsAsking] = useState(false)

  const stop = (keepPartialFiles: boolean) => {
    setIsAsking(false)
    void cancel(keepPartialFiles)
  }

  return (
    <section aria-label="Download progress">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <Percent progress={progress} />
        {progress?.retry ? (
          <p role="status">
            The connection was lost. Trying again ({progress.retry.attempt} of {progress.retry.of}).
          </p>
        ) : (
          <div className="tabular-nums md:text-right md:text-[17px]">
            {progress?.secondsLeft != null && (
              <p className="font-semibold">{formatTimeLeft(progress.secondsLeft)}</p>
            )}
            {progress?.bytesPerSecond ? (
              <p className="text-muted-foreground">
                {formatBytes(progress.bytesPerSecond)} per second
              </p>
            ) : null}
          </div>
        )}
      </div>
      <div className="mt-4">
        <JoiningLines
          progress={progress}
          isSoundOnly={choice.quality.kind === 'audio'}
          hasSubtitles={choice.subtitles !== undefined}
        />
      </div>
      {progress?.restarted && (
        <p role="status" className="mt-2">
          {RESTARTED[progress.restarted]}
        </p>
      )}
      {warnings.map((warning) => (
        <p key={warning} className="mt-2">
          {warning}
        </p>
      ))}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button disabled={isStopping} onClick={addAnother}>
          Add another video
        </Button>
        <Button disabled={isStopping} onClick={() => setIsAsking(true)}>
          {isStopping ? 'Stopping' : 'Cancel download'}
        </Button>
      </div>

      {isAsking && <StopDialog onClose={() => setIsAsking(false)} onStop={stop} />}
    </section>
  )
}

function Percent({ progress }: { progress: Progress | null }) {
  // Before the first report nothing is known. Later, null means an unknown size.
  const percent = progress ? progress.percent : 0
  const shown = percent === null ? null : Math.floor(percent)
  return (
    <p
      role="progressbar"
      aria-label="Download"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown ?? undefined}
      className={cn(
        'font-display font-semibold tabular-nums',
        shown === null ? 'text-[26px] leading-tight' : 'text-6xl leading-[0.9] md:text-[104px]',
      )}
    >
      {shown === null ? 'Downloading, size unknown' : `${shown}%`}
    </p>
  )
}
