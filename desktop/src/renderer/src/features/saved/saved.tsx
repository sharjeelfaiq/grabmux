import { useState } from 'react'
import { useShownCount } from '@shared/ui/watch/last-watched'
import { useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useHistoryList } from '@shared/ui/saved/history-list'
import { STILL_KNOWN } from '@shared/ui/saved/saved-before'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useChoosingKeys } from './choosing'
import { CollectionLine } from './collections'
import { DeleteDialog } from './delete-dialog'
import { OrderMenu } from './history-order'
import { RenameDialog } from './rename-dialog'
import { FailedTile, SavedTile } from './saved-tile'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { Moving } from '@/ui/moving'
import { WordTabs } from '@/ui/word-tabs'

/** How many are drawn at first, and with each press. */
const STEP = 24

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved() {
  const { problem, show } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty, emptyCollection } =
    useHistoryList()
  const [wanted, setWanted] = useState(STEP)
  const count = useShownCount(entries, wanted, STEP)
  useChoosingKeys(entries)
  const isChoosing = useIsChoosing()
  const [isAsking, setIsAsking] = useState(false)
  const shown = entries.slice(0, count)
  const [first] = shown
  // The newest one is large, where the window has room for it.
  const lead = first?.kind === 'saved' && first.item.bytes !== null ? first.key : null
  const words = search?.view.words.trim()
  return (
    <section aria-label="Saved videos" className="space-y-4">
      <CollectionLine />
      {!isEmpty && (
        <div className="flex flex-wrap items-center gap-x-5">
          <div className="mr-auto">
            <WordTabs label="Show" choices={filters} chosen={filter} onChange={show} />
          </div>
          {total && <p className="text-sm text-muted-foreground tabular-nums">{total}</p>}
          {search && <OrderMenu search={search} />}
        </div>
      )}
      {search && words && (
        <p className="flex flex-wrap items-center gap-x-2">
          Titles with “{words}”
          <Button variant="plain" onClick={() => search.change({ words: '' })}>
            Show all
          </Button>
        </p>
      )}
      {problem && !isChoosing && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      {entries.length === 0 && (
        <p className="text-muted-foreground">
          {isEmpty ? 'Your videos will be here once they are saved.' : nothing}
        </p>
      )}
      {emptyCollection !== null && (
        <Button onClick={() => useCollectionStore.getState().showOne(emptyCollection)}>
          Add videos
        </Button>
      )}
      <Moving
        as="ul"
        order={shown.map(({ key }) => key).join()}
        aria-label="Saved videos"
        className="grid grid-cols-[repeat(auto-fill,minmax(205px,1fr))] gap-x-5 gap-y-6"
      >
        {shown.map((entry) =>
          entry.kind === 'saved' ? (
            <SavedTile
              key={entry.key}
              item={entry.item}
              isLead={entry.key === lead}
              entries={entries}
            />
          ) : (
            <FailedTile key={entry.key} item={entry.item} entries={entries} />
          ),
        )}
      </Moving>
      {entries.length > count && <Button onClick={() => setWanted(count + STEP)}>Show more</Button>}
      {!isEmpty && (
        <Button variant="plain" className="-ml-2" onClick={() => setIsAsking(true)}>
          Clear history
        </Button>
      )}
      <Button variant="plain" className="-ml-2" onClick={() => useSendStore.getState().show()}>
        {sendName()}
      </Button>
      <DeleteDialog />
      <RenameDialog />
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </section>
  )
}

function ClearDialog({ onClose }: { onClose: () => void }) {
  const clear = useHistoryStore((state) => state.clear)
  return (
    <Dialog title="Clear the history?" onClose={onClose}>
      <p className="mt-2">
        The list is only on this PC, and it becomes empty. Your videos stay in their folders and are
        not deleted. {STILL_KNOWN}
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
