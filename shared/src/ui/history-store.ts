import './grabmux'
import type { HistoryList, RequestInput } from '@shared/api'
import { create } from 'zustand'

interface HistoryStore {
  /** Null until the backend has answered. */
  items: HistoryList | null
  problem: string | null
  load: () => Promise<void>
  open: (input: RequestInput<'history:open'>) => Promise<void>
  remove: (id: number) => Promise<void>
  clear: () => Promise<void>
}

export const useHistoryStore = create<HistoryStore>((set) => {
  grabmux.onDownloadEvent((event) => {
    if (event.type === 'finished') void useHistoryStore.getState().load()
  })

  const change = async (ask: () => Promise<HistoryList>): Promise<void> => {
    try {
      set({ items: await ask(), problem: null })
    } catch {
      set({ problem: 'The history could not be used. Close Grabmux, open it and try again.' })
    }
  }
  const load = () => change(() => grabmux.getHistory())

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
    remove: (id) => change(() => grabmux.removeFromHistory({ id })),
    clear: () => change(() => grabmux.clearHistory()),
  }
})

/** The newest videos that are still where they were saved. */
export const savedLast = (items: HistoryList | null): HistoryList =>
  items?.filter(({ isMissing }) => !isMissing).slice(0, 3) ?? []

/** The lists work just as well without a picture. */
export const loadPicture = (videoId: string): Promise<string | null> =>
  grabmux.getPicture({ videoId }).catch(() => null)
