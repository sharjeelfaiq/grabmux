import '@shared/ui/common/grabmux'
import type { OutageNews } from '@shared/facts/problems/outage'
import { create } from 'zustand'

interface OutageState {
  /** A problem that everyone has. Null when there is none, and when nobody could be asked. */
  news: OutageNews | null
  load: () => Promise<void>
  close: () => Promise<void>
}

export const useOutageStore = create<OutageState>((set, get) => ({
  news: null,
  load: async () => set({ news: await grabmux.getOutage() }),
  close: async () => {
    const { news } = get()
    if (!news) return
    set({ news: { ...news, isClosed: true } })
    await grabmux.closeOutage({ id: news.id })
  },
}))
