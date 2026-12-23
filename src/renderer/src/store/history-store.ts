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
  window.grabmux.onDownloadEvent((event) => {
    if (event.type === 'finished') void useHistoryStore.getState().load()
  })

  const change = async (ask: () => Promise<HistoryList>): Promise<void> => {
    try {
      set({ items: await ask(), problem: null })
    } catch {
      set({ problem: 'The history could not be used. Close Grabmux, open it and try again.' })
    }
  }
  const load = () => change(() => window.grabmux.getHistory())

  return {
    items: null,
    problem: null,
    load,
    open: async (input) => {
      const problem = await window.grabmux.openFromHistory(input)
      // A file that has just disappeared is marked in the list.
      await load()
      if (problem) set({ problem })
    },
    remove: (id) => change(() => window.grabmux.removeFromHistory({ id })),
    clear: () => change(() => window.grabmux.clearHistory()),
  }
})
