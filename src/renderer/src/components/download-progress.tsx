import { useState } from 'react'
import type { DownloadStep, Progress } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { formatTimeLeft } from '@shared/format-time-left'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useDownloadStore, type RunningDownload } from '@/store/download-store'

const STEPS: { step: DownloadStep; label: string }[] = [
  { step: 'video', label: 'Video' },
  { step: 'audio', label: 'Audio' },
  { step: 'merging', label: 'Merging' },
  { step: 'checking', label: 'Checking' },
]

export function DownloadProgress({ download }: { download: RunningDownload }) {
  const { progress, warnings, isStopping, quality } = download
  // Sound on its own has no video stream, and nothing to merge it with.
  const steps =
    quality.kind === 'audio'
      ? STEPS.filter(({ step }) => step === 'audio' || step === 'checking')
      : STEPS
  const cancel = useDownloadStore((state) => state.cancel)
  const [isAsking, setIsAsking] = useState(false)

  const stop = (keepPartialFiles: boolean) => {
    setIsAsking(false)
    void cancel(keepPartialFiles)
  }

  return (
    <section aria-label="Download progress">
      <ProgressBar progress={progress} />
      <ol className="mt-3 flex gap-6 text-muted-foreground md:gap-8">
        {steps.map(({ step, label }) => (
          <li
            key={step}
            aria-current={progress?.step === step ? 'step' : undefined}
            className={cn(
              'border-b-3 border-transparent',
              progress?.step === step && 'border-signal font-semibold text-foreground',
            )}
          >
            {label}
          </li>
        ))}
      </ol>
      {progress?.retry && (
        <p role="status" className="mt-3">
          The connection was lost. Trying again ({progress.retry.attempt} of {progress.retry.of}).
        </p>
      )}
      <p className={cn('mt-3 flex min-h-6 gap-6 tabular-nums', progress?.retry && 'hidden')}>
        {progress?.bytesPerSecond ? (
          <span>{formatBytes(progress.bytesPerSecond)} per second</span>
        ) : null}
        {progress?.secondsLeft != null && <span>{formatTimeLeft(progress.secondsLeft)}</span>}
      </p>
      {warnings.map((warning) => (
        <p key={warning} className="mt-2">
          {warning}
        </p>
      ))}
      <Button className="mt-5" disabled={isStopping} onClick={() => setIsAsking(true)}>
        {isStopping ? 'Stopping' : 'Cancel download'}
      </Button>

      {isAsking && (
        <Dialog title="Stop this download?" onClose={() => setIsAsking(false)}>
          <p className="mt-2">
            You can keep the unfinished files, or delete them to free the space.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="default" onClick={() => setIsAsking(false)}>
              Keep downloading
            </Button>
            <Button onClick={() => stop(true)}>Stop and keep files</Button>
            <Button onClick={() => stop(false)}>Stop and delete files</Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}

function ProgressBar({ progress }: { progress: Progress | null }) {
  // Before the first report nothing is known. Later, null means an unknown size.
  const percent = progress ? progress.percent : 0
  const shown = percent === null ? null : Math.floor(percent)
  return (
    <>
      <p
        className={cn(
          'font-display leading-none font-semibold tabular-nums',
          shown === null ? 'text-[26px]' : 'text-5xl md:text-7xl',
        )}
      >
        {shown === null ? 'Downloading, size unknown' : `${shown}%`}
      </p>
      <div
        role="progressbar"
        aria-label="Download"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown ?? undefined}
        className="mt-4 h-5 overflow-hidden rounded-md border-2 border-foreground bg-card"
      >
        <div className="h-full bg-signal" style={{ width: `${percent ?? 0}%` }} />
      </div>
    </>
  )
}
