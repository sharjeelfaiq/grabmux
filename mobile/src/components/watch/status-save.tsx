import { useHistoryStore } from '@shared/ui/history-store'
import { useWatchStore, type Shown } from '@shared/ui/watch-store'
import { useEffect } from 'react'
import { AppState, View } from 'react-native'
import { isSavedStatus, useStatusStore } from '../../store/status-store'
import { Button } from '../../ui/button'
import { ON_PICTURE } from '../../ui/colours'
import { Text } from '../../ui/text'

/** Below a status that is open. Looking at one copies nothing. */
export function StatusSave({ now }: { now: Shown }) {
  const { found, isSaving, savingOne, read, saveOne } = useStatusStore()
  const saved = useHistoryStore((state) => state.items)
  useEffect(() => {
    // WhatsApp may have removed it since the page was read.
    void read()
    const change = AppState.addEventListener('focus', () => void read())
    return () => change.remove()
  }, [read, now.key])
  const status = found?.state === 'found' && found.items.find(({ uri }) => uri === now.key)
  const isSaved = status !== false && isSavedStatus(saved, status?.name)
  const save = async () => {
    const problem = await saveOne(now.key)
    const { list, at, change } = useWatchStore.getState()
    // The user may have gone on to the next one.
    if (problem && list?.[at]?.key === now.key) change({ note: problem })
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <Text size="small" style={{ flexGrow: 1, flexShrink: 1, flexBasis: 180, color: ON_PICTURE }}>
        Ask the person who posted it before you share it.
      </Text>
      <View accessibilityLiveRegion="polite">
        <Button
          variant="default"
          disabled={isSaving || isSaved}
          onPress={() => void save()}
          style={{ minWidth: 104 }}
        >
          {isSaved ? 'Saved' : savingOne === now.key ? 'Saving...' : 'Save'}
        </Button>
      </View>
    </View>
  )
}
