import { STILL_KNOWN } from '@shared/ui/saved-before'
import type { HistoryList } from '@shared/api'
import { deleteTexts, useHistoryList } from '@shared/ui/history-list'
import { useHistoryStore } from '@shared/ui/history-store'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Dialog } from '../ui/dialog'
import { Stack, Wrap } from '../ui/layout'
import { moveNext } from '../ui/motion'
import { Alert, Heading, Text } from '../ui/text'
import { HistorySearchBar } from './history-search'
import { FailedTile, SavedTile } from './saved-tile'

/** How many are drawn at first, and with each press. */
const STEP = 24
const GAP = 12
/** Two beside each other on a phone, and more where there is room. */
const columnsFor = (width: number) => Math.max(2, Math.floor(width / 220))

/** Every saved video with its picture, and the downloads that failed for good. */
export function Saved() {
  const colours = useColours()
  const { problem, show, deleting } = useHistoryStore()
  const { entries, search, nothing, filter, filters, total, isEmpty } = useHistoryList()
  const [count, setCount] = useState(STEP)
  const more = () => {
    moveNext()
    setCount(count + STEP)
  }
  const [isAsking, setIsAsking] = useState(false)
  const columns = columnsFor(useWindowDimensions().width)
  if (isEmpty && !problem) return null
  return (
    <Stack>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
        <Heading style={{ flex: 1 }}>Saved</Heading>
        {total && (
          <Text size="small" tone="muted">
            {total}
          </Text>
        )}
      </View>
      <Wrap gap={6} accessibilityLabel="Show">
        {filters.map(({ value, label }) => (
          <Button key={value} isSmall isOn={value === filter} onPress={() => show(value)}>
            {label}
          </Button>
        ))}
      </Wrap>
      {search && <HistorySearchBar search={search} />}
      {problem && <Alert>{problem}</Alert>}
      {entries.length === 0 && !isEmpty && <Text>{nothing}</Text>}
      <View
        accessibilityLabel="Saved videos"
        style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -GAP / 2, rowGap: 20 }}
      >
        {entries.slice(0, count).map((entry) => (
          <View key={entry.key} style={{ width: `${100 / columns}%`, paddingHorizontal: GAP / 2 }}>
            {entry.kind === 'saved' ? (
              <SavedTile item={entry.item} />
            ) : (
              <FailedTile item={entry.item} />
            )}
          </View>
        ))}
      </View>
      {entries.length > count && <Button onPress={more}>Show more</Button>}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingTop: 12,
          borderTopWidth: 1,
          borderTopColor: colours.border,
        }}
      >
        <Text size="small" tone="muted" style={{ flex: 1 }}>
          This list stays on this phone. Clearing it does not delete any video.
        </Text>
        <Button isSmall onPress={() => setIsAsking(true)}>
          Clear history
        </Button>
      </View>
      {deleting && <DeleteDialog item={deleting} />}
      {isAsking && <ClearDialog onClose={() => setIsAsking(false)} />}
    </Stack>
  )
}

function ClearDialog({ onClose }: { onClose: () => void }) {
  const clear = useHistoryStore((state) => state.clear)
  return (
    <Dialog title="Clear the history?" onClose={onClose}>
      <Text>
        The list becomes empty. Your videos stay in their folders and are not deleted. {STILL_KNOWN}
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

function DeleteDialog({ item }: { item: HistoryList[number] }) {
  const { askToDelete, deleteFiles } = useHistoryStore()
  const texts = deleteTexts(item)
  const close = () => askToDelete(null)
  return (
    <Dialog title={texts.title} onClose={close}>
      <Text isBold>{texts.name}</Text>
      <Text>{texts.note}</Text>
      <Button variant="default" onPress={close}>
        {texts.keep}
      </Button>
      <Button onPress={() => void deleteFiles()}>{texts.delete}</Button>
    </Dialog>
  )
}
