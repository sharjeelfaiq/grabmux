import { useState } from 'react'
import { useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useHistoryList } from '@shared/ui/saved/history-list'
import { STILL_KNOWN } from '@shared/ui/saved/saved-before'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { sendName } from '@shared/ui/send/send-view'
import { useChoosingKeys } from './choosing'
import { CollectionLine } from './collections'
import { DeleteDialog } from './delete-dialog'
import { useDrawnTiles } from './drawn-tiles'
import { OrderMenu } from './history-order'
import { RenameDialog } from './rename-dialog'
import { FailedTile, SavedTile } from './saved-tile'
import { Button } from '@/ui/button'
import { Filters } from '@/ui/connected'
import { RemoveDialog } from '@/ui/dialog'
import { Empty } from '@/ui/empty'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { Moving } from '@/ui/moving'
import { Alert } from '@/ui/notice'

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved() {
  const { problem, show } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty, emptyCollection } =
    useHistoryList()
  const { from, to, above, under, below } = useDrawnTiles(entries)
  useChoosingKeys(entries)
  const isChoosing = useIsChoosing()
  const [isAsking, setIsAsking] = useState(false)
  const [first] = entries
  // The newest one is large, where the window has room for it.
  const lead = first?.kind === 'saved' && first.item.bytes !== null ? first.key : null
  const words = search?.view.words.trim()
  return (
    <section aria-label="Saved videos" className="space-y-4">
      <CollectionLine />
      {!isEmpty && (
        <div className="flex flex-wrap items-center gap-x-5">
          <Filters label="Show" choices={filters} chosen={filter} onChange={show} />
          {total && <p className="ml-auto text-sm text-muted-foreground tabular-nums">{total}</p>}
          <div className={total ? '-mr-2 flex' : '-mr-2 ml-auto flex'}>
            {search && <OrderMenu search={search} />}
            <MoreMenu title="All saved videos">
              <MenuGroup name="Open and share">
                <MenuButton onClick={() => useSendStore.getState().show([], 'phone')}>
                  {sendName('phone')}
                </MenuButton>
              </MenuGroup>
              <MenuGroup name="Remove">
                <MenuButton onClick={() => setIsAsking(true)}>Clear history</MenuButton>
              </MenuGroup>
            </MoreMenu>
          </div>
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
      {problem && !isChoosing && <Alert>{problem}</Alert>}
      {entries.length === 0 && (
        <Empty text={isEmpty ? 'Your videos will be here once they are saved.' : nothing}>
          {isEmpty && (
            <>
              <Button onClick={() => void useVideoStore.getState().pasteLink()}>
                Paste a link
              </Button>
              <Button onClick={() => useSendStore.getState().show([], 'phone')}>
                {sendName('phone')}
              </Button>
            </>
          )}
          {emptyCollection !== null && (
            <Button onClick={() => useCollectionStore.getState().showOne(emptyCollection)}>
              Add videos
            </Button>
          )}
        </Empty>
      )}
      <Moving
        as="ul"
        // Of all, so that nothing glides only because others are drawn.
        order={entries.map(({ key }) => key).join()}
        aria-label="Saved videos"
        className="grid grid-cols-[repeat(auto-fill,minmax(205px,1fr))] gap-x-5 gap-y-4"
      >
        {above > 0 && <li aria-hidden style={{ gridColumn: '1 / -1', height: above }} />}
        {entries
          .slice(from, to)
          .map((entry, index) =>
            entry.kind === 'saved' ? (
              <SavedTile
                key={entry.key}
                at={from + index + 1}
                item={entry.item}
                isLead={entry.key === lead}
                entries={entries}
              />
            ) : (
              <FailedTile
                key={entry.key}
                at={from + index + 1}
                item={entry.item}
                entries={entries}
              />
            ),
          )}
      </Moving>
      <div ref={below} aria-hidden style={{ height: under }} />
      <DeleteDialog />
      <RenameDialog />
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </section>
  )
}

function ClearDialog({ onClose }: { onClose: () => void }) {
  const clear = useHistoryStore((state) => state.clear)
  return (
    <RemoveDialog
      title="Clear the history?"
      keep="Keep history"
      remove="Clear history"
      onClose={onClose}
      onRemove={() => {
        onClose()
        void clear()
      }}
    >
      <p>
        The list is only on this PC, and it becomes empty. Your videos stay in their folders and are
        not deleted. {STILL_KNOWN}
      </p>
    </RemoveDialog>
  )
}
