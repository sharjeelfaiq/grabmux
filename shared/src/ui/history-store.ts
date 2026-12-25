import './grabmux'
import type { HistoryList, RequestInput } from '@shared/api'
import { create } from 'zustand'
import { useUndoStore } from './undo-store'

interface HistoryStore {
  /** Null until the backend has answered. */
  items: HistoryList | null
  problem: string | null
  load: () => Promise<void>
  open: (input: RequestInput<'history:open'>) => Promise<void>
  remove: (id: number) => Promise<void>
  clear: () => Promise<void>
}

export const useHistoryStore = create<HistoryStore>((set, get) => {
  grabmux.onDownloadEvent((event) => {
    if (event.type === 'finished') void useHistoryStore.getState().load()
  })

  /** Answers whether it worked. */
  const change = async (ask: () => Promise<HistoryList>): Promise<boolean> => {
    try {
      set({ items: await ask(), problem: null })
      return true
    } catch {
      set({ problem: 'The history could not be used. Close Grabmux, open it and try again.' })
      return false
    }
  }
  /** The user can have them back for a moment. */
  const takeOut = async (removed: HistoryList, ask: () => Promise<HistoryList>) => {
    if (!(await change(ask)) || removed.length === 0) return
    const undo = () => change(() => grabmux.restoreHistory())
    useUndoStore
      .getState()
      .offer({ from: 'history', titles: removed.map(({ title }) => title), undo })
  }
  const load = async () => void (await change(() => grabmux.getHistory()))

  return {
    items: null,
    problem: null,
    load,
    open: async (input) => {
      const problem = await grabmux.openFromHistory(input)
      // A file that has just disappeared is marked in the list.
      await load()
      if (problem) set({ problem })
    },
    remove: (id) => {
      const removed = get().items?.filter((item) => item.id === id) ?? []
      return takeOut(removed, () => grabmux.removeFromHistory({ id }))
    },
    clear: () => takeOut(get().items ?? [], () => grabmux.clearHistory()),
  }
})

/** The newest videos that are still where they were saved. */
export const savedLast = (items: HistoryList | null): HistoryList =>
  items?.filter(({ isMissing }) => !isMissing).slice(0, 3) ?? []

/** The lists work just as well without a picture. */
export const loadPicture = (videoId: string): Promise<string | null> =>
  grabmux.getPicture({ videoId }).catch(() => null)
