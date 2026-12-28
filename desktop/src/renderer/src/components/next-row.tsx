import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/facts/problems/failures'
import { nameWithSubtitles } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import { missingSubtitlesMessage } from '@shared/facts/text/subtitles'
import { canChange, useChangeStore } from '@shared/ui/queue/change-store'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import type { VideoRow } from '@shared/ui/queue/queue-view'
import { LogButtons } from '@/components/failure-message'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { MenuButton, MoreMenu, StayingButton } from '@/components/ui/more-menu'

type Item = QueueState['items'][number]

/** A video in the list, with everything that can be done with it in its menu. */
export function NextRow({ item, isFirst, isLast, isNext }: VideoRow) {
  const { videoId, title, quality, subtitles, state, missingSubtitles } = item
  return (
    <li className="flex items-center gap-3.5">
      {/* A video from a list has its title and its picture only after it was read. */}
      <SavedPicture key={title} videoId={videoId} className="w-28 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="line-clamp-2 text-[15px] leading-5 font-semibold wrap-anywhere">{title}</p>
        <p className="text-muted-foreground">
          {nameWithSubtitles(quality, subtitles !== undefined)}
          {state === 'done' ? ', saved and checked' : isNext && ', next'}
        </p>
        {state === 'failed' && (
          <p className="text-destructive">
            {explain(item.failure ?? 'unknown', siteOf(videoId)).title}
          </p>
        )}
        {missingSubtitles.length > 0 && <p>{missingSubtitlesMessage(missingSubtitles)}</p>}
        {item.isHeldBack && <p>{SAVED_LOW}</p>}
        {item.notes.map((note) => (
          <p key={note}>{SAVED_NOTES[note]}</p>
        ))}
        {state === 'failed' && <TryAgain item={item} />}
      </div>
      <ItemMenu item={item} isFirst={isFirst} isLast={isLast} />
    </li>
  )
}

function TryAgain({ item: { id, title, failure } }: { item: Item }) {
  const retry = useQueueStore((store) => store.retry)
  if (!canTryAgain(failure ?? 'unknown')) return null
  return (
    <Button
      variant="plain"
      className="-ml-2"
      aria-label={`Try again: ${title}`}
      onClick={() => void retry(id)}
    >
      Try again
    </Button>
  )
}

function ItemMenu({ item, ...place }: { item: Item; isFirst: boolean; isLast: boolean }) {
  const { id, title, state, log } = item
  const { move, remove, cancel } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const entry = (name: string, run: () => Promise<unknown>) => (
    <MenuButton aria-label={`${name}: ${title}`} onClick={() => void run()}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu title={title} className="-mr-2">
      {state === 'waiting' && (
        <>
          <StayingButton
            aria-label={`Move up: ${title}`}
            disabled={place.isFirst}
            run={() => move({ id, to: 'up' })}
          >
            Move up
          </StayingButton>
          <StayingButton
            aria-label={`Move down: ${title}`}
            disabled={place.isLast}
            run={() => move({ id, to: 'down' })}
          >
            Move down
          </StayingButton>
        </>
      )}
      {canChange(item) && entry('Change quality', () => change(item))}
      {state === 'running'
        ? entry('Cancel', () => cancel({ id, keepPartialFiles: false }))
        : entry('Remove', () => remove(id))}
      {log && <LogButtons key={log} log={log} title={title} />}
    </MoreMenu>
  )
}
