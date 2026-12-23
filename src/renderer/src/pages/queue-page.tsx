import { useState, type MouseEvent } from 'react'
import type { Progress, QueueState } from '@shared/api'
import { FAILURES } from '@shared/failures'
import { formatBytes } from '@shared/format-bytes'
import { formatTimeLeft } from '@shared/format-time-left'
import { qualityName } from '@shared/quality'
import { missingSubtitlesMessage } from '@shared/subtitles'
import { RESTARTED, STEPS } from '@/components/download-progress'
import { FailureReport } from '@/components/failure-message'
import { PageLayout } from '@/components/page-layout'
import { StopDialog } from '@/components/stop-dialog'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/app-store'
import { useQueueStore } from '@/store/queue-store'

type Item = QueueState['items'][number]

export function QueuePage() {
  const { queue, problem, start } = useQueueStore()
  const openPage = useAppStore((state) => state.openPage)
  if (!queue) return <PageLayout title="Queue">{null}</PageLayout>

  const { items, isRunning, stop } = queue
  const waiting = items.filter(({ state }) => state === 'waiting')
  const isIdle = waiting.length > 0 && !isRunning
  return (
    <PageLayout
      title="Queue"
      footer={
        // After a stop, the button is beside the explanation.
        isIdle &&
        !stop && (
          <>
            <p className="min-w-0 flex-1">
              The queue is not running. Videos are saved one at a time, from top to bottom.
            </p>
            <Button variant="default" onClick={() => void start()}>
              Start queue
            </Button>
          </>
        )
      }
    >
      <div className="space-y-6">
        {stop && isIdle && (
          <FailureReport
            failure={stop.failure}
            message={stop.message}
            note="The queue stopped, because the next videos would probably fail for the same reason. They keep their place."
            step={{ label: 'Start queue again', run: () => void start() }}
            onSignedIn={() => void start()}
          />
        )}
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        {items.length > 0 ? (
          <ol
            aria-label="Videos in the queue"
            className="divide-y divide-border rounded-md border border-border bg-card"
          >
            {items.map((item) => (
              <QueueRow
                key={item.id}
                item={item}
                isFirst={item === waiting[0]}
                isLast={item === waiting.at(-1)}
              />
            ))}
          </ol>
        ) : (
          <div className="max-w-[56ch] space-y-3 md:pt-8">
            <h2 className="font-display text-[26px] leading-tight font-semibold">
              The queue is empty
            </h2>
            <p>Paste a link on the Download page, then choose Add to queue.</p>
            <Button onClick={() => openPage('download')}>Go to Download</Button>
          </div>
        )}
      </div>
    </PageLayout>
  )
}

function QueueRow({ item, isFirst, isLast }: { item: Item; isFirst: boolean; isLast: boolean }) {
  const { remove, cancel, move } = useQueueStore()
  const [isAsking, setIsAsking] = useState(false)
  const { id, title, quality, subtitles, state, jobId, missingSubtitles } = item

  /** A row that moves would otherwise lose the keyboard's place. */
  const moveTo = async ({ currentTarget }: MouseEvent<HTMLButtonElement>, to: 'up' | 'down') => {
    const buttons = [...currentTarget.parentElement!.querySelectorAll('button')]
    await move({ id, to })
    requestAnimationFrame(() =>
      (currentTarget.disabled ? buttons.find(({ disabled }) => !disabled) : currentTarget)?.focus(),
    )
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-72">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
        <p className="text-muted-foreground">
          {qualityName(quality)}
          {subtitles && ' with subtitles'}, <ItemState item={item} />
        </p>
        {missingSubtitles.length > 0 && <p>{missingSubtitlesMessage(missingSubtitles)}</p>}
        {jobId && state === 'running' && <ItemProgress jobId={jobId} />}
      </div>
      <div className="flex flex-wrap gap-2">
        {state === 'waiting' && (
          <>
            <Button
              aria-label={`Move up: ${title}`}
              disabled={isFirst}
              onClick={(event) => void moveTo(event, 'up')}
            >
              Move up
            </Button>
            <Button
              aria-label={`Move down: ${title}`}
              disabled={isLast}
              onClick={(event) => void moveTo(event, 'down')}
            >
              Move down
            </Button>
          </>
        )}
        {state === 'running' ? (
          <Button
            aria-label={`Cancel: ${title}`}
            // Before the download starts there are no files to ask about.
            onClick={() =>
              jobId ? setIsAsking(true) : void cancel({ id, keepPartialFiles: false })
            }
          >
            Cancel
          </Button>
        ) : (
          <Button aria-label={`Remove: ${title}`} onClick={() => void remove(id)}>
            Remove
          </Button>
        )}
      </div>
      {isAsking && state === 'running' && (
        <StopDialog
          onClose={() => setIsAsking(false)}
          onStop={(keepPartialFiles) => {
            setIsAsking(false)
            void cancel({ id, keepPartialFiles })
          }}
        />
      )}
    </li>
  )
}

function ItemState({ item: { state, failure, jobId } }: { item: Item }) {
  if (state === 'waiting') return 'waiting'
  if (state === 'done') return <span className="text-success">saved and checked</span>
  if (state === 'running') return jobId ? 'downloading' : 'getting ready'
  return <span className="text-destructive">failed: {FAILURES[failure ?? 'unknown'].title}</span>
}

function ItemProgress({ jobId }: { jobId: string }) {
  const report = useQueueStore(({ progress }) =>
    progress?.jobId === jobId ? progress.report : null,
  )
  const percent = report ? report.percent : 0
  return (
    <div className="mt-2">
      <div
        role="progressbar"
        aria-label="Download"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent === null ? undefined : Math.floor(percent)}
        className="h-3 overflow-hidden rounded-md border border-foreground bg-card"
      >
        <div className="h-full bg-signal" style={{ width: `${percent ?? 0}%` }} />
      </div>
      <p className="mt-1 tabular-nums">{report ? describe(report) : 'Starting'}</p>
      {report?.restarted && <p>{RESTARTED[report.restarted]}</p>}
    </div>
  )
}

function describe({ step, percent, bytesPerSecond, secondsLeft, retry }: Progress): string {
  if (retry) return `The connection was lost. Trying again (${retry.attempt} of ${retry.of}).`
  return [
    percent === null ? 'Size unknown' : `${Math.floor(percent)}%`,
    STEPS.find((one) => one.step === step)?.label,
    bytesPerSecond && `${formatBytes(bytesPerSecond)} per second`,
    secondsLeft !== null && formatTimeLeft(secondsLeft),
  ]
    .filter(Boolean)
    .join(', ')
}
