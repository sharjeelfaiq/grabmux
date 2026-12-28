import { useChoiceStore, useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useHistoryList } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { STILL_KNOWN } from '@shared/ui/saved/saved-before'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useShownCount } from '@shared/ui/watch/last-watched'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/dialog'
import { moveNext } from '../../ui/motion'
import { Alert, Text } from '../../ui/text'
import { WordTabs } from '../../ui/word-tabs'
import { CollectionLine } from './collections'
import { DeleteDialog } from './delete-dialog'
import { Spot, useDragChoice } from './drag-choice'
import { OrderButton } from './history-order'
import { RenameDialog } from './rename-dialog'
import { FailedTile, SavedTile } from './saved-tile'

/** How many are drawn at first, and with each press. */
const STEP = 25
const GAP = 16
/** With more room, all pictures have the same size, because one alone would fill the screen. */
const WIDE = 600

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved() {
  const { problem, show } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty, emptyCollection } =
    useHistoryList()
  const [wanted, setWanted] = useState(STEP)
  const count = useShownCount(entries, wanted, STEP)
  const more = () => {
    moveNext()
    setWanted(count + STEP)
  }
  const [isAsking, setIsAsking] = useState(false)
  const { width } = useWindowDimensions()
  const isWide = width >= WIDE
  const columns = isWide ? Math.floor(width / 220) : 2
  const shown = entries.slice(0, count)
  const [first] = shown
  const lead = !isWide && first?.kind === 'saved' ? first : undefined
  const tiles = lead ? shown.slice(1) : shown
  const isChoosing = useIsChoosing()
  const { list, spots, hold, touches } = useDragChoice({
    keys: shown.map(({ key }) => key),
    chosen: () => useChoiceStore.getState().chosen,
    choose: useChoiceStore.getState().choose,
  })

  return (
    <View style={{ gap: 12 }}>
      <CollectionLine />
      {!isEmpty && (
        <WordTabs
          label="Show"
          choices={filters}
          chosen={filter}
          onChange={show}
          end={search && <OrderButton search={search} />}
        />
      )}
      {problem && !isChoosing && <Alert style={{ paddingHorizontal: 20 }}>{problem}</Alert>}
      {entries.length === 0 && (
        <Text tone="muted" style={{ paddingHorizontal: 20 }}>
          {isEmpty ? 'Your videos will be here once they are saved.' : nothing}
        </Text>
      )}
      {emptyCollection !== null && (
        <Button
          style={{ alignSelf: 'flex-start', marginLeft: 20 }}
          onPress={() => useCollectionStore.getState().showOne(emptyCollection)}
        >
          Add videos
        </Button>
      )}
      <View
        ref={list}
        collapsable={false}
        {...touches}
        accessibilityLabel="Saved videos"
        style={{ gap: 22 }}
      >
        {lead && (
          <Spot key={lead.key} id={lead.key} spots={spots}>
            <SavedTile item={lead.item} isLarge onHold={hold} />
          </Spot>
        )}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            paddingHorizontal: 20 - GAP / 2,
            rowGap: 22,
          }}
        >
          {tiles.map((entry) => (
            <Spot
              key={entry.key}
              id={entry.key}
              spots={spots}
              style={{ width: `${100 / columns}%`, paddingHorizontal: GAP / 2 }}
            >
              {entry.kind === 'saved' ? (
                <SavedTile item={entry.item} onHold={hold} />
              ) : (
                <FailedTile item={entry.item} onHold={hold} />
              )}
            </Spot>
          ))}
        </View>
      </View>
      {entries.length > count && (
        <Button variant="plain" onPress={more}>
          Show more
        </Button>
      )}
      {!isEmpty && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingLeft: 20,
            paddingRight: 12,
          }}
        >
          <Text size="small" tone="muted" style={{ flex: 1 }}>
            {total}
          </Text>
          <Button variant="plain" onPress={() => setIsAsking(true)}>
            Clear history
          </Button>
        </View>
      )}
      <Button
        variant="plain"
        style={{ alignSelf: 'flex-start', marginLeft: 12 }}
        onPress={() => useSendStore.getState().show()}
      >
        {sendName()}
      </Button>
      <DeleteDialog />
      <RenameDialog />
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </View>
  )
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
