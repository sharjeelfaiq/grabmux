import '@shared/ui/common/grabmux'
import type { UnfinishedList } from '@shared/api'
import { create } from 'zustand'
import { useDownloadStore } from './download-store'
import { words } from '@shared/ui/common/words'
import { useVideoStore } from '@shared/ui/video/video-store'

interface UnfinishedStore {
  items: UnfinishedList
  problem: string | null
  load: () => Promise<void>
  /** Reads the video again, because its addresses expire, and goes on from its files. */
  goOn: (item: UnfinishedList[number]) => Promise<void>
  /** For the recording of a stream, which needs the site no more. */
  saveRecording: (item: UnfinishedList[number]) => Promise<void>
  remove: (id: number) => Promise<void>
}

export const useUnfinishedStore = create<UnfinishedStore>((set, get) => {
  grabmux.onDownloadEvent((event) => {
    if (event.type !== 'progress') void get().load()
  })
  grabmux.onQueueChange(() => void get().load())

  return {
    items: [],
    problem: null,

    load: async () => {
      // The list is only an offer, so a failure is not worth a message.
      const items = await grabmux.getUnfinished().catch(() => null)
      if (items) set({ items })
    },

    goOn: async ({ videoId, quality, subtitles }) => {
      set({ problem: null })
      const choice = { quality, subtitles }
      const video = await useVideoStore.getState().openVideo(videoId, choice)
      if (video) await useDownloadStore.getState().start(video, choice)
    },

    saveRecording: async (item) => {
      set({ problem: null })
      set({ problem: await useDownloadStore.getState().saveRecording(item) })
    },

    remove: async (id) => {
      try {
        set({ items: await grabmux.deleteUnfinished({ id }), problem: null })
      } catch {
        set({
          problem: `Some files could not be deleted. They are still ${words.unfinishedPlace}.`,
        })
      }
    },
  }
})
