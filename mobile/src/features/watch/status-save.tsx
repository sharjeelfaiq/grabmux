import { useHistoryStore } from '@shared/ui/saved/history-store'
import { isFromHistory, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { savedStatus, savedText, useStatusStore } from '../statuses/status-store'

/** What was saved of one that is open. A status that is not saved yet, or whose file is gone, has nothing. */
export function savedItemOf(one: Shown) {
  if (isFromHistory(one)) return one.item
  const { found } = useStatusStore.getState()
  const status = found?.state === 'found' && found.items.find(({ uri }) => uri === one.key)
  return status ? savedStatus(useHistoryStore.getState().items, status.name) : undefined
}

/** The same for the screen, which changes with it. */
export function useSavedItem(one: Shown) {
  useStatusStore(({ found }) => found)
  useHistoryStore(({ items }) => items)
  return savedItemOf(one)
}

/** For a status that is open. Looking at one copies nothing. */
export function useStatusSave(now: Shown) {
  const { isSaving, savingOne, read, saveOne } = useStatusStore()
  const item = useSavedItem(now)
  useEffect(() => {
    // WhatsApp may have removed it since the page was read.
    void read()
    const change = AppState.addEventListener('focus', () => void read())
    return () => change.remove()
  }, [read, now.key])
  return {
    item,
    isSaving,
    isSavingThis: savingOne === now.key,
    save: async () => {
      const problem = await saveOne(now.key)
      const { list, at, change } = useWatchStore.getState()
      // The user may have gone on to the next one.
      if (list?.[at]?.key === now.key) change({ note: problem ?? savedText(1) })
    },
  }
}
