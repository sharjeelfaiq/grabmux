import { useState } from 'react'
import type { QueueState } from '@shared/api'
import { blockedTexts, stopOffer } from '@shared/ui/sign-in/blocked'
import { useChangeStore } from '@shared/ui/queue/change-store'
import { ALLOW_DATA, holdTexts } from '@shared/ui/queue/hold'
import { keyOf } from '@shared/ui/queue/order'
import { SHOWN_ROWS, useNextList, type VideoRow } from '@shared/ui/queue/queue-view'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useScheduleStore } from '@shared/ui/queue/schedule-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { ReminderNotices } from '@/features/sign-in/bot-check'
import { CutOffNotice } from '@/features/problems/cut-off'
import { FailureReport } from '@/features/problems/failure-message'
import { NextGroup } from './next-group'
import { NextRow } from './next-row'
import { useMoved, useReorder } from './reorder'
import { ScheduleDialog, ScheduleNotice } from './schedule'
import { Button } from '@/ui/button'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { Moving } from '@/ui/moving'
import { Alert, Notice } from '@/ui/notice'

/** The videos that wait for their turn, and what became of some that did. */
export function NextList({ queue }: { queue: QueueState }) {
  const start = useQueueStore((state) => state.start)
  const changeAll = useChangeStore((store) => store.open)
  const plan = useScheduleStore((store) => store.open)
  const [count, setCount] = useState(SHOWN_ROWS)
  const { isEmpty, failed, others, isMore, canChangeAll, hasStart, hasPlan } = useNextList(
    queue,
    count,
  )
  const { rows, list, place } = useReorder(others, count)
  const moved = useMoved((state) => state.place)
  if (isEmpty) return null
  return (
    <>
      {failed.length > 0 && <NotSaved rows={failed} />}
      {rows.length > 0 && (
        <section aria-labelledby="next" className="min-w-0 space-y-3">
          <div className="-mr-2 flex min-h-9 items-center gap-1">
            <h2 id="next" className="mr-auto text-xl leading-tight font-bold">
              Next
            </h2>
            {hasStart && (
              <Button variant="plain" onClick={() => void start()}>
                Start all
              </Button>
            )}
            {(hasPlan || canChangeAll) && (
              <MoreMenu title="All waiting videos">
                <MenuGroup name="Change">
                  {hasPlan && <MenuButton onClick={plan}>Start later</MenuButton>}
                  {canChangeAll && (
                    <MenuButton onClick={() => void changeAll()}>
                      Change all waiting videos
                    </MenuButton>
                  )}
                </MenuGroup>
              </MoreMenu>
            )}
          </div>
          <Moving as="ol" {...list} aria-label="Videos in the queue" className="relative space-y-4">
            {rows.map((row) =>
              'group' in row ? (
                <NextGroup key={keyOf(row)} row={row} queue={queue} place={place(row)} />
              ) : (
                <NextRow key={keyOf(row)} row={row} place={place(row)} />
              ),
            )}
          </Moving>
          {/* For screen readers, which do not see where it went. */}
          <p role="status" className={moved ? 'sr-only' : 'hidden'}>
            {moved}
          </p>
        </section>
      )}
      {isMore && <Button onClick={() => setCount(count + SHOWN_ROWS)}>Show more</Button>}
    </>
  )
}

/** What needs the user stands above what goes on by itself. */
const NotSaved = ({ rows }: { rows: VideoRow[] }) => (
  <section aria-labelledby="not-saved" className="min-w-0 space-y-3">
    <h2 id="not-saved" className="text-xl leading-tight font-bold">
      Not saved
    </h2>
    <Moving
      as="ol"
      order={rows.map(keyOf).join()}
      aria-label="Videos that were not saved"
      className="space-y-4"
    >
      {rows.map((row) => (
        <NextRow key={keyOf(row)} row={row} />
      ))}
    </Moving>
  </section>
)

/** Why the queue does not go on, and what the user can do. */
export function QueueNotices({ queue }: { queue: QueueState }) {
  const { start, problem } = useQueueStore()
  // An open panel says itself what went wrong there.
  const isPanelOpen = useVideoStore(({ state }) => state.status !== 'empty')
  const { stop, isRunning, items, schedule } = queue
  return (
    <>
      {stop && !isRunning && items.some(({ state }) => state === 'waiting') && (
        <FailureReport
          failure={stop.failure}
          message={stop.message}
          {...stopOffer(queue, stop.failure, () => void start())}
          onSignedIn={() => void start()}
        />
      )}
      <CutOffNotice />
      <ReminderNotices queue={queue} start={() => void start()} />
      {schedule && <ScheduleNotice schedule={schedule} />}
      <ScheduleDialog />
      <HoldNotice queue={queue} />
      {blockedTexts(queue).map(({ site, title, message }) => (
        <Notice key={site} label={title} isProblem>
          <p role="status" className="font-semibold">
            {title}
          </p>
          <p className="max-w-[62ch]">{message}</p>
        </Notice>
      ))}
      {problem && !isPanelOpen && <Alert>{problem}</Alert>}
    </>
  )
}

function HoldNotice({ queue }: { queue: QueueState }) {
  const allowData = useQueueStore((state) => state.allowData)
  const hold = holdTexts(queue)
  if (!hold) return null
  return (
    <Notice
      label="Waiting for the connection"
      buttons={
        hold.canAllow && <Button onClick={() => void allowData(hold.id)}>{ALLOW_DATA}</Button>
      }
    >
      <p role="status">{hold.message}</p>
      <p className="line-clamp-2 text-muted-foreground wrap-anywhere">
        {hold.video}, {hold.size}
      </p>
    </Notice>
  )
}
