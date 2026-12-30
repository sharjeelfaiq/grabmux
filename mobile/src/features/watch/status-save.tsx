import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { savedStatus, savedText, useStatusStore } from '../statuses/status-store'

/** For a status that is open. Looking at one copies nothing. */
export function useStatusSave(now: Shown) {
  const { found, isSaving, savingOne, read, saveOne } = useStatusStore()
  const saved = useHistoryStore((state) => state.items)
  useEffect(() => {
    // WhatsApp may have removed it since the page was read.
    void read()
    const change = AppState.addEventListener('focus', () => void read())
    return () => change.remove()
  }, [read, now.key])
  const status = found?.state === 'found' && found.items.find(({ uri }) => uri === now.key)
  return {
    /** Undefined until it is saved, and again when its file is gone. */
    item: status ? savedStatus(saved, status.name) : undefined,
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
