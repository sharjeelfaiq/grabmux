import { useState } from 'react'
import type { HistoryList } from '@shared/api'
import { deleteTexts, useHistoryList } from '@shared/ui/history-list'
import { STILL_KNOWN } from '@shared/ui/saved-before'
import { useHistoryStore } from '@shared/ui/history-store'
import { HistorySearchBar } from '@/components/history-search'
import { FailedTile, SavedTile } from '@/components/saved-tile'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Moving } from '@/components/ui/moving'

/** How many are drawn at first, and with each press. */
const STEP = 24

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved() {
  const { problem, show, deleting } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty } = useHistoryList()
  const [count, setCount] = useState(STEP)
  const [isAsking, setIsAsking] = useState(false)
  const shown = entries.slice(0, count)
  if (isEmpty && !problem) return null
  return (
    <section aria-labelledby="saved" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <h2 id="saved" className="text-[22px] leading-tight font-bold">
          Saved
        </h2>
        <div role="group" aria-label="Show" className="mr-auto flex flex-wrap gap-1.5">
          {filters.map(({ value, label }) => (
            <Button
              key={value}
              aria-pressed={value === filter}
              onClick={() => show(value)}
              className="min-h-8.5 aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {label}
            </Button>
          ))}
        </div>
        {total && <p className="text-sm text-muted-foreground tabular-nums">{total}</p>}
      </div>
      {search && <HistorySearchBar search={search} />}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {entries.length === 0 && !isEmpty && <p>{nothing}</p>}
      <Moving
        as="ul"
        order={shown.map(({ key }) => key).join()}
        aria-label="Saved videos"
        className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-5 gap-y-6"
      >
        {shown.map((entry) =>
          entry.kind === 'saved' ? (
            <SavedTile key={entry.key} item={entry.item} />
          ) : (
            <FailedTile key={entry.key} item={entry.item} />
          ),
        )}
      </Moving>
      {entries.length > count && <Button onClick={() => setCount(count + STEP)}>Show more</Button>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-4">
        <p className="min-w-0 flex-1 basis-60 text-sm text-muted-foreground">
          This list stays on this PC. Clearing it does not delete any video.
        </p>
        <Button onClick={() => setIsAsking(true)}>Clear history</Button>
      </div>
      {deleting && <DeleteDialog item={deleting} />}
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </section>
  )
}

function ClearDialog({ onClose }: { onClose: () => void }) {
  const clear = useHistoryStore((state) => state.clear)
  return (
    <Dialog title="Clear the history?" onClose={onClose}>
      <p className="mt-2">
        The list becomes empty. Your videos stay in their folders and are not deleted. {STILL_KNOWN}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={onClose}>
          Keep history
        </Button>
        <Button
          onClick={() => {
            onClose()
            void clear()
          }}
        >
          Clear history
        </Button>
      </div>
    </Dialog>
  )
}

function DeleteDialog({ item }: { item: HistoryList[number] }) {
  const { askToDelete, deleteFiles } = useHistoryStore()
  const texts = deleteTexts(item)
  const close = () => askToDelete(null)
  return (
    <Dialog title={texts.title} onClose={close}>
      <p className="mt-2 font-semibold wrap-anywhere">{texts.name}</p>
      <p className="mt-1">{texts.note}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={close}>
          {texts.keep}
        </Button>
        <Button onClick={() => void deleteFiles()}>{texts.delete}</Button>
      </div>
    </Dialog>
  )
}
