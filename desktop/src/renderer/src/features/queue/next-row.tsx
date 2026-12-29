import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/facts/problems/failures'
import { nameWithSubtitles } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import { missingSubtitlesMessage } from '@shared/facts/text/subtitles'
import { canChange, useChangeStore } from '@shared/ui/queue/change-store'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { canMove } from '@shared/ui/queue/order'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import type { StateWord, VideoRow } from '@shared/ui/queue/queue-view'
import { LogButtons } from '@/features/problems/failure-message'
import { VideoParts } from '@/ui/rows/video-parts'
import { Button } from '@/ui/button'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { hasMenu } from '@/ui/menus/right-click'
import { cn } from '@/lib/utils'
import { DragSign, MOVABLE, MoveButtons, type RowPlace } from './reorder'

type Item = QueueState['items'][number]

/** A video in the list, with everything that can be done with it in its menu. */
export function NextRow({ row, place }: { row: VideoRow; place?: RowPlace }) {
  const { item, isNext, word } = row
  const { videoId, title, quality, subtitles, state, missingSubtitles } = item
  const about = nameWithSubtitles(quality, subtitles !== undefined)
  return (
    <li className={cn('group/move flex items-center gap-3', MOVABLE)} {...place} {...hasMenu()}>
      <VideoParts
        isInQueue
        videoId={videoId}
        isPale={word === 'Paused'}
        title={title}
        facts={
          state === 'failed' ? (
            <span className="text-destructive">
              <b className="font-semibold">{word}</b>:{' '}
              {explain(item.failure ?? 'unknown', siteOf(videoId)).title}
            </span>
          ) : (
            <>
              <StateWords word={word} />
              {about}
              {isNext && word !== 'Next' && ', next'}
            </>
          )
        }
      >
        {missingSubtitles.length > 0 && <p>{missingSubtitlesMessage(missingSubtitles)}</p>}
        {item.isHeldBack && <p>{SAVED_LOW}</p>}
        {item.notes.map((note) => (
          <p key={note}>{SAVED_NOTES[note]}</p>
        ))}
        {state === 'failed' && <TryAgain item={item} />}
      </VideoParts>
      <DragSign row={row} />
      <ItemMenu row={row} about={about} />
    </li>
  )
}

/** At the beginning of the facts. It is said and read, so its look alone means nothing. */
export const StateWords = ({ word }: { word: StateWord }) => (
  <>
    <b className="font-semibold text-foreground">{word}</b>
    {', '}
  </>
)

function TryAgain({ item: { id, title, failure } }: { item: Item }) {
  const retry = useQueueStore((store) => store.retry)
  if (!canTryAgain(failure ?? 'unknown')) return null
  return (
    <Button
      variant="plain"
      className="-ml-3"
      aria-label={`Try again: ${title}`}
      onClick={() => void retry(id)}
    >
      Try again
    </Button>
  )
}

function ItemMenu({ row, about }: { row: VideoRow; about: string }) {
  const { item } = row
  const { id, title, state, log } = item
  const { remove, cancel } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const entry = (name: string, run: () => Promise<unknown>) => (
    <MenuButton aria-label={`${name}: ${title}`} onClick={() => void run()}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu title={title} className="-mr-2" note={state === 'failed' && <p>{about}</p>}>
      <MenuGroup name="Open and share">
        {log && <LogButtons key={log} log={log} title={title} />}
      </MenuGroup>
      <MenuGroup name="Change">
        {canMove(row) && <MoveButtons row={row} title={title} />}
        {canChange(item) && entry('Change quality', () => change(item))}
      </MenuGroup>
      <MenuGroup name="Remove">
        {state === 'running'
          ? entry('Cancel', () => cancel({ id, keepPartialFiles: false }))
          : entry('Remove', () => remove(id))}
      </MenuGroup>
    </MoreMenu>
  )
}
