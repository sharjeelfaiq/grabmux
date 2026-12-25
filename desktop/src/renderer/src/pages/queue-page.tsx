import { useState, type MouseEvent } from 'react'
import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/failures'
import { qualityName } from '@shared/quality'
import { siteOf } from '@shared/sites'
import { missingSubtitlesMessage } from '@shared/subtitles'
import { blockedTexts, stopNote } from '@shared/ui/blocked'
import { canChange, useChangeStore } from '@shared/ui/change-store'
import { ALLOW_DATA, holdTexts } from '@shared/ui/hold'
import { SAVED_LOW } from '@shared/ui/held-back'
import { ChangeDialog } from '@/components/change-dialog'
import { FailureReport, LogButtons } from '@/components/failure-message'
import { PageLayout } from '@/components/page-layout'
import { SavedPicture } from '@/components/saved-picture'
import { ProgressLine } from '@/components/sidebar'
import { StopDialog } from '@/components/stop-dialog'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/lib/notice'
import { cn } from '@/lib/utils'
import { useAppStore } from '@shared/ui/app-store'
import { progressText, RESTARTED, SAVED_NOTES } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { waitingVideos } from '@shared/ui/queue-view'

type Item = QueueState['items'][number]

export function QueuePage() {
  const { queue, problem, start } = useQueueStore()
  const openPage = useAppStore((state) => state.openPage)
  const changeAll = useChangeStore((store) => store.open)
  if (!queue) return <PageLayout title="Queue">{null}</PageLayout>

  const { items, isRunning, stop, hold } = queue
  const { waiting, next, needsStart } = waitingVideos(queue)
  const isIdle = waiting.length > 0 && !isRunning
  return (
    <PageLayout
      title="Queue"
      footer={
        // After a stop, the button is beside the explanation.
        needsStart &&
        !(stop && isIdle) && (
          <div className="flex items-center gap-4">
            <p className="min-w-0 flex-1">
              {isRunning
                ? 'The videos you did not start wait until you start the queue.'
                : 'The queue is not running. Videos are saved one at a time, from top to bottom.'}
            </p>
            <Button variant="default" onClick={() => void start()}>
              Start queue
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-6">
        {stop && isIdle && (
          <FailureReport
            failure={stop.failure}
            message={stop.message}
            note={stopNote(stop.failure)}
            step={{ label: 'Start queue again', run: () => void start() }}
            onSignedIn={() => void start()}
          />
        )}
        <HoldNotice queue={queue} />
        {blockedTexts(queue).map(({ site, title, message }) => (
          <section key={site} aria-label={title} className={cn(NOTICE, 'mt-0')}>
            <div className="min-w-0 flex-1 basis-60">
              <p role="status" className="font-semibold">
                {title}
              </p>
              <p className="max-w-[62ch]">{message}</p>
            </div>
          </section>
        ))}
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        {items.length > 0 ? (
          <ol
            aria-label="Videos in the queue"
            className="divide-y divide-border overflow-hidden rounded-md border border-border bg-card"
          >
            {items.map((item) => (
              <QueueRow
                key={item.id}
                item={item}
                isFirst={item === waiting[0]}
                isNext={item === next}
                isLast={item === waiting.at(-1)}
              />
            ))}
          </ol>
        ) : (
          <div className="max-w-[56ch] space-y-3">
            <h2 className="text-[19px] font-semibold">The queue is empty</h2>
            <p>
              Paste a link on the Download page, then choose Add to queue. You can also paste
              several links, one on each line.
            </p>
            <Button onClick={() => openPage('download')}>Go to Download</Button>
          </div>
        )}
        {waiting.length > 1 && (
          <Button onClick={() => void changeAll()}>Change all waiting videos</Button>
        )}
        <ChangeDialog />
        {isRunning && !hold && (
          <p className="text-muted-foreground">
            Videos are saved one at a time, from top to bottom.
          </p>
        )}
      </div>
    </PageLayout>
  )
}

function HoldNotice({ queue }: { queue: QueueState }) {
  const allowData = useQueueStore((state) => state.allowData)
  const hold = holdTexts(queue)
  if (!hold) return null
  return (
    <section aria-label="Waiting for the connection" className={cn(NOTICE, 'mt-0')}>
      <div className="min-w-0 flex-1 basis-60">
        <p role="status">{hold.message}</p>
        <p className="line-clamp-2 text-muted-foreground wrap-anywhere">
          {hold.video}, {hold.size}
        </p>
      </div>
      {hold.canAllow && <Button onClick={() => void allowData(hold.id)}>{ALLOW_DATA}</Button>}
    </section>
  )
}

interface QueueRowProps {
  item: Item
  /** Among those that wait. */
  isFirst: boolean
  isLast: boolean
  isNext: boolean
}

function QueueRow({ item, isFirst, isLast, isNext }: QueueRowProps) {
  const { remove, cancel, move, retry } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const [isAsking, setIsAsking] = useState(false)
  const { id, videoId, title, quality, subtitles, state, jobId, missingSubtitles, failure, log } =
    item

  /** A row that moves would otherwise lose the keyboard's place. */
  const moveTo = async ({ currentTarget }: MouseEvent<HTMLButtonElement>, to: 'up' | 'down') => {
    const buttons = [...currentTarget.parentElement!.querySelectorAll('button')]
    await move({ id, to })
    requestAnimationFrame(() =>
      (currentTarget.disabled ? buttons.find(({ disabled }) => !disabled) : currentTarget)?.focus(),
    )
  }

  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5',
        state === 'running' && 'bg-signal-pale',
      )}
    >
      {/* A video from a list has its title and its picture only after it was read. */}
      <SavedPicture key={title} videoId={videoId} />
      <div className="min-w-0 flex-1 basis-48">
        <p className="line-clamp-2 font-semibold wrap-anywhere">{title}</p>
        <p className={cn(state !== 'running' && 'text-muted-foreground')}>
          {qualityName(quality)}
          {subtitles && ' with subtitles'}, <ItemState item={item} isNext={isNext} />
        </p>
        {missingSubtitles.length > 0 && <p>{missingSubtitlesMessage(missingSubtitles)}</p>}
        {item.isHeldBack && <p>{SAVED_LOW}</p>}
        {item.notes.map((note) => (
          <p key={note}>{SAVED_NOTES[note]}</p>
        ))}
        {jobId && state === 'running' && <ItemProgress jobId={jobId} />}
      </div>
      <div className="flex flex-wrap">
        {state === 'waiting' && (
          <>
            <Button
              variant="link"
              aria-label={`Move up: ${title}`}
              disabled={isFirst}
              onClick={(event) => void moveTo(event, 'up')}
            >
              Move up
            </Button>
            <Button
              variant="link"
              aria-label={`Move down: ${title}`}
              disabled={isLast}
              onClick={(event) => void moveTo(event, 'down')}
            >
              Move down
            </Button>
          </>
        )}
        {state === 'failed' && canTryAgain(failure ?? 'unknown') && (
          <Button aria-label={`Try again: ${title}`} onClick={() => void retry(id)}>
            Try again
          </Button>
        )}
        {canChange(item) && (
          <Button variant="link" aria-label={`Change: ${title}`} onClick={() => void change(item)}>
            Change
          </Button>
        )}
        {state === 'failed' && log && <LogButtons key={log} log={log} title={title} />}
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
          <Button variant="link" aria-label={`Remove: ${title}`} onClick={() => void remove(id)}>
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

function ItemState({
  item: { state, failure, jobId, videoId },
  isNext,
}: {
  item: Item
  isNext: boolean
}) {
  if (state === 'waiting') return isNext ? 'next' : 'waiting'
  if (state === 'done') return <span className="text-success">saved and checked</span>
  if (state === 'running') return jobId ? 'downloading' : 'getting ready'
  return (
    <span className="text-destructive">
      not saved: {explain(failure ?? 'unknown', siteOf(videoId)).title}
    </span>
  )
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
      >
        <ProgressLine percent={percent} className="h-3" />
      </div>
      <p className="mt-1 tabular-nums">{report ? progressText(report) : 'Starting'}</p>
      {report?.restarted && <p>{RESTARTED[report.restarted]}</p>}
    </div>
  )
}
