import type { UnfinishedList } from '@shared/api'
import { create } from 'zustand'
import { useDownloadStore } from './download-store'
import { useVideoStore } from './video-store'

interface UnfinishedStore {
  items: UnfinishedList
  problem: string | null
  load: () => Promise<void>
  /** Reads the video again, because its addresses expire, and goes on from its files. */
  goOn: (item: UnfinishedList[number]) => Promise<void>
  remove: (id: number) => Promise<void>
}

export const useUnfinishedStore = create<UnfinishedStore>((set, get) => {
  window.grabmux.onDownloadEvent((event) => {
    if (event.type !== 'progress') void get().load()
  })
  window.grabmux.onQueueChange(() => void get().load())

  return {
    items: [],
    problem: null,

    load: async () => {
      // The list is only an offer, so a failure is not worth a message.
      const items = await window.grabmux.getUnfinished().catch(() => null)
      if (items) set({ items })
    },

    goOn: async ({ videoId, quality, subtitles }) => {
      set({ problem: null })
      const choice = { quality, subtitles }
      const video = await useVideoStore.getState().openVideo(videoId, choice)
      if (video) await useDownloadStore.getState().start(video, choice)
    },

    remove: async (id) => {
      try {
        set({ items: await window.grabmux.deleteUnfinished({ id }), problem: null })
      } catch {
        set({ problem: 'Some files could not be deleted. They are still in the save folder.' })
      }
    },
  }
})
