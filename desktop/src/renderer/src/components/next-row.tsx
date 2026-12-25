import type { MouseEvent } from 'react'
import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/failures'
import { qualityName } from '@shared/quality'
import { siteOf } from '@shared/sites'
import { missingSubtitlesMessage } from '@shared/subtitles'
import { canChange, useChangeStore } from '@shared/ui/change-store'
import { SAVED_LOW } from '@shared/ui/held-back'
import { SAVED_NOTES } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { LogButtons } from '@/components/failure-message'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { MenuButton, MoreMenu } from '@/components/ui/more-menu'

type Item = QueueState['items'][number]

interface NextRowProps {
  item: Item
  /** The user has asked for the buttons that change the list. */
  isChanging: boolean
  /** Among those that wait. */
  isFirst: boolean
  isLast: boolean
  isNext: boolean
}

export function NextRow({ item, isChanging, isFirst, isLast, isNext }: NextRowProps) {
  const { videoId, title, quality, subtitles, state, missingSubtitles } = item
  const cancel = useQueueStore((store) => store.cancel)
  return (
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
      {/* A video from a list has its title and its picture only after it was read. */}
      <SavedPicture key={title} videoId={videoId} className="w-28 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 basis-40">
        <p className="line-clamp-2 leading-5 font-semibold wrap-anywhere">{title}</p>
        <p className="text-sm text-muted-foreground">
          {qualityName(quality)}
          {subtitles && ' with subtitles'}, <ItemState item={item} isNext={isNext} />
        </p>
        {missingSubtitles.length > 0 && (
          <p className="text-sm">{missingSubtitlesMessage(missingSubtitles)}</p>
        )}
        {item.isHeldBack && <p className="text-sm">{SAVED_LOW}</p>}
        {item.notes.map((note) => (
          <p key={note} className="text-sm">
            {SAVED_NOTES[note]}
          </p>
        ))}
      </div>
      {state === 'waiting' && isChanging && (
        <WaitingButtons item={item} isFirst={isFirst} isLast={isLast} />
      )}
      {state === 'running' && (
        <Button
          aria-label={`Cancel: ${title}`}
          onClick={() => void cancel({ id: item.id, keepPartialFiles: false })}
        >
          Cancel
        </Button>
      )}
      {(state === 'done' || state === 'failed') && <EndedButtons item={item} />}
    </li>
  )
}

function ItemState({ item: { state, failure, videoId }, isNext }: { item: Item; isNext: boolean }) {
  if (state === 'waiting' || state === 'running') return isNext ? 'next' : 'waiting'
  if (state !== 'failed') return <span className="text-success">saved and checked</span>
  return (
    <span className="text-destructive">
      not saved: {explain(failure ?? 'unknown', siteOf(videoId)).title}
    </span>
  )
}

function WaitingButtons({ item, ...place }: { item: Item; isFirst: boolean; isLast: boolean }) {
  const { id, title } = item
  const { move, remove } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  /** A row that moves would otherwise lose the keyboard's place. */
  const moveTo = async ({ currentTarget }: MouseEvent<HTMLButtonElement>, to: 'up' | 'down') => {
    const buttons = [...currentTarget.parentElement!.querySelectorAll('button')]
    await move({ id, to })
    requestAnimationFrame(() =>
      (currentTarget.disabled ? buttons.find(({ disabled }) => !disabled) : currentTarget)?.focus(),
    )
  }
  return (
    <div className="flex w-full flex-wrap gap-2">
      <Button
        aria-label={`Move up: ${title}`}
        disabled={place.isFirst}
        onClick={(event) => void moveTo(event, 'up')}
      >
        Move up
      </Button>
      <Button
        aria-label={`Move down: ${title}`}
        disabled={place.isLast}
        onClick={(event) => void moveTo(event, 'down')}
      >
        Move down
      </Button>
      <Button aria-label={`Change: ${title}`} onClick={() => void change(item)}>
        Change
      </Button>
      <Button aria-label={`Remove: ${title}`} onClick={() => void remove(id)}>
        Remove
      </Button>
    </div>
  )
}

function EndedButtons({ item }: { item: Item }) {
  const { id, title, state, failure, log } = item
  const { remove, retry } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  return (
    <div className="flex gap-2">
      {state === 'failed' && canTryAgain(failure ?? 'unknown') && (
        <Button aria-label={`Try again: ${title}`} onClick={() => void retry(id)}>
          Try again
        </Button>
      )}
      <MoreMenu title={title}>
        {canChange(item) && (
          <MenuButton aria-label={`Change: ${title}`} onClick={() => void change(item)}>
            Change quality
          </MenuButton>
        )}
        <MenuButton aria-label={`Remove: ${title}`} onClick={() => void remove(id)}>
          Remove
        </MenuButton>
        {log && <LogButtons key={log} log={log} title={title} />}
      </MoreMenu>
    </div>
  )
}
