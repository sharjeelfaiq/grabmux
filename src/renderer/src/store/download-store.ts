import type { DownloadEvent, Progress, Video } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'

export type DownloadState =
  | { status: 'idle'; refusal?: string }
  | { status: 'starting' }
  | { status: 'running'; jobId: string; warnings: string[]; progress: Progress | null }
  | { status: 'finished'; file: string }
  | { status: 'failed'; step: 'download' | 'merge' | 'check'; output: string }

interface DownloadStore {
  download: DownloadState
  start: (video: Video, quality: QualityChoice) => Promise<void>
  /** Goes back to choosing a video. */
  clear: () => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => {
  const onEvent = (event: DownloadEvent) => {
    const { download } = get()
    if (download.status !== 'running' || download.jobId !== event.jobId) return
    switch (event.type) {
      case 'progress':
        return set({ download: { ...download, progress: event.progress } })
      case 'finished':
        return set({ download: { status: 'finished', file: event.file } })
      case 'cancelled':
        return set({ download: { status: 'idle' } })
      case 'failed':
        return set({ download: { status: 'failed', step: event.step, output: event.output } })
    }
  }
  window.grabmux.onDownloadEvent(onEvent)

  return {
    download: { status: 'idle' },

    start: async (video, quality) => {
      const { status } = get().download
      if (status === 'starting' || status === 'running') return
      set({ download: { status: 'starting' } })
      try {
        const reply = await window.grabmux.startDownload({ videoId: video.id, quality })
        const download: DownloadState = reply.ok
          ? { status: 'running', jobId: reply.jobId, warnings: reply.warnings, progress: null }
          : { status: 'idle', refusal: reply.message }
        // A refusal can mean that the folder has just gone.
        if (!reply.ok) void useAppStore.getState().loadSettings()
        set({ download })
      } catch {
        const refusal = 'The download could not be started. Close Grabmux, open it and try again.'
        set({ download: { status: 'idle', refusal } })
      }
    },

    clear: () => set({ download: { status: 'idle' } }),
  }
})
