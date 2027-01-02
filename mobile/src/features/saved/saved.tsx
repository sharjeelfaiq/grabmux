import { useChoiceStore, useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useHistoryList } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { STILL_KNOWN } from '@shared/ui/saved/saved-before'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { memo, useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { useIsTight } from '../../ui/letters'
import { Notice } from '../../ui/layout'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { Alert, Text } from '../../ui/text'
import { Connected } from '../../ui/connected'
import { CollectionLine } from './collections'
import { DeleteDialog } from './delete-dialog'
import { OrderButton } from './history-order'
import { LongList } from './long-list'
import { RenameDialog } from './rename-dialog'
import { FailedTile, SavedTile, tileHeight } from './saved-tile'
import { useRoom } from '../../ui/room'

const GAP = 16
/** Beside the pictures. Each of them has half a gap on both sides too. */
const EDGE = 20 - GAP / 2
/** With more room, all pictures have the same size, because one alone would fill the screen. */
const WIDE = 480

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved({ onPaste }: { onPaste: () => void }) {
  const { problem, show } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty, emptyCollection } =
    useHistoryList()
  const [isAsking, setIsAsking] = useState(false)
  const { width, fontScale } = useRoom()
  const isWide = width >= WIDE
  // Below a picture in the grid, the words have half of the page without its edges and the three dots.
  const isTight = useIsTight(width / 2 + 64, 85)
  const wide = Math.floor(width / Math.max(220, 150 * fontScale))
  const columns = isWide ? wide : isTight ? 1 : 2
  const [first] = entries
  const hasLead = !isWide && first?.kind === 'saved'
  const isByTime = search?.view.order !== 'largest'
  const isChoosing = useIsChoosing()

  return (
    <View style={{ gap: 12 }}>
      <CollectionLine />
      {!isEmpty && (
        <View style={{ paddingHorizontal: 20 }}>
          <Connected label="Show" choices={filters} chosen={filter} onChange={show} />
        </View>
      )}
      {!isEmpty && (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8 }}
        >
          <Text size="small" tone="muted" style={{ flex: 1 }}>
            {total}
          </Text>
          {search && <OrderButton search={search} />}
          <MoreMenu title="All saved videos">
            <MenuGroup name="Open and share">
              <MenuButton onPress={() => useSendStore.getState().show([], 'pc')}>
                {sendName('pc')}
              </MenuButton>
            </MenuGroup>
            <MenuGroup name="Remove">
              <MenuButton onPress={() => setIsAsking(true)}>Clear history</MenuButton>
            </MenuGroup>
          </MoreMenu>
        </View>
      )}
      {problem && !isChoosing && <Alert style={{ paddingHorizontal: 20 }}>{problem}</Alert>}
      {entries.length === 0 && (
        <View style={{ width: '100%', maxWidth: 640, paddingHorizontal: 20 }}>
          <Notice
            action={
              isEmpty ? (
                <>
                  <Button onPress={onPaste}>Paste a link</Button>
                  <Button onPress={() => useSendStore.getState().show([], 'pc')}>
                    {sendName('pc')}
                  </Button>
                </>
              ) : (
                emptyCollection !== null && (
                  <Button onPress={() => useCollectionStore.getState().showOne(emptyCollection)}>
                    Add videos
                  </Button>
                )
              )
            }
          >
            <Text>{isEmpty ? 'Your videos will be here once they are saved.' : nothing}</Text>
          </Notice>
        </View>
      )}
      {entries.length > 0 && (
        <LongList
          label="Saved videos"
          items={entries}
          keyOf={({ key }) => key}
          sortOf={(entry, index) => (index === 0 && hasLead ? 'large' : sortOf(entry))}
          heightOf={(kind) => {
            const isLarge = kind === 'large'
            return tileHeight(isLarge ? width : (width - 2 * EDGE) / columns - GAP, fontScale)
          }}
          wordsOf={isByTime ? ({ time }) => monthOf(time) : undefined}
          chosen={() => useChoiceStore.getState().chosen}
          choose={useChoiceStore.getState().choose}
          {...{ columns, hasLead, gap: 22, edge: EDGE, between: GAP / 2 }}
          draw={(entry, hold, index) => (
            <Tile entry={entry} isLarge={index === 0 && hasLead} onHold={hold} />
          )}
        />
      )}
      <DeleteDialog />
      <RenameDialog />
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </View>
  )
}

type Entry = ReturnType<typeof useHistoryList>['entries'][number]

/** What makes a tile higher than the others. */
const sortOf = ({ kind, item }: Entry): string => {
  if (kind === 'failed') return kind
  return item.bytes === null ? 'missing' : item.files ? 'files' : 'tile'
}
/** Like "November 2026". */
const monthOf = (time: number): string =>
  new Date(time).toLocaleDateString([], { month: 'long', year: 'numeric' })

interface TileProps {
  entry: Entry
  isLarge: boolean
  onHold: (key: string) => void
}
/** Drawn again only when something of it has changed, because the list changes with each screen. */
const Tile = memo(function Tile({ entry, isLarge, onHold }: TileProps) {
  if (entry.kind === 'failed') return <FailedTile item={entry.item} onHold={onHold} />
  return <SavedTile item={entry.item} isLarge={isLarge} onHold={onHold} />
}, isSameTile)
/** The entries are new each time, and what they are about is not. */
function isSameTile(one: TileProps, other: TileProps): boolean {
  const isSame = one.entry.item === other.entry.item && one.entry.kind === other.entry.kind
  return isSame && one.isLarge === other.isLarge && one.onHold === other.onHold
}

function ClearDialog({ onClose }: { onClose: () => void }) {
  const clear = useHistoryStore((state) => state.clear)
  return (
    <Dialog title="Clear the history?" onClose={onClose}>
      <Text>
        The list is only on this phone, and it becomes empty. Your videos stay in their folders and
        are not deleted. {STILL_KNOWN}
      </Text>
      <Button variant="default" onPress={onClose}>
        Keep history
      </Button>
      <Button
        isDeleting
        onPress={() => {
          onClose()
          void clear()
        }}
      >
        Clear history
      </Button>
    </Dialog>
  )
}
