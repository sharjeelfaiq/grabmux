import type { DownloadEvent, Progress, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'

export interface RunningDownload {
  status: 'running'
  jobId: string
  video: Video
  quality: QualityChoice
  warnings: string[]
  /** Null until the first report. */
  progress: Progress | null
  /** Set once the user has chosen to stop. */
  isStopping: boolean
  keepPartialFiles?: boolean
}
export interface FinishedDownload {
  status: 'finished'
  jobId: string
  video: Video
  file: string
  bytes: number
}
export interface FailedDownload {
  status: 'failed'
  video: Video
  quality: QualityChoice
  failure: Failure
  canResume: boolean
}
export type DownloadState =
  | { status: 'idle'; refusal?: string; note?: string }
  | { status: 'starting' }
  | RunningDownload
  | FinishedDownload
  | FailedDownload

interface DownloadStore {
  download: DownloadState
  start: (video: Video, quality: QualityChoice) => Promise<void>
  cancel: (keepPartialFiles: boolean) => Promise<void>
  /** Goes back to choosing a video. */
  clear: () => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => {
  window.grabmux.onDownloadEvent((event) => {
    const { download } = get()
    if (download.status === 'running' && download.jobId === event.jobId) {
      set({ download: afterEvent(download, event) })
    }
  })

  return {
    download: { status: 'idle' },

    start: async (video, quality) => {
      const { status } = get().download
      if (status === 'starting' || status === 'running') return
      set({ download: { status: 'starting' } })
      try {
        const reply = await window.grabmux.startDownload({ videoId: video.id, quality })
        if (reply.ok) {
          const { jobId, warnings } = reply
          const progress = null
          set({
            download: {
              status: 'running',
              jobId,
              video,
              quality,
              warnings,
              progress,
              isStopping: false,
            },
          })
        } else {
          set({ download: { status: 'idle', refusal: reply.message } })
          // A refusal can mean that the folder has just gone.
          void useAppStore.getState().loadSettings()
        }
      } catch {
        const refusal = 'The download could not be started. Close Grabmux, open it and try again.'
        set({ download: { status: 'idle', refusal } })
      }
    },

    cancel: async (keepPartialFiles) => {
      const { download } = get()
      if (download.status !== 'running' || download.isStopping) return
      set({ download: { ...download, isStopping: true, keepPartialFiles } })
      await window.grabmux.cancelDownload({ jobId: download.jobId, keepPartialFiles })
    },

    clear: () => set({ download: { status: 'idle' } }),
  }
})

function afterEvent(download: RunningDownload, event: DownloadEvent): DownloadState {
  const { jobId, video, quality } = download
  switch (event.type) {
    case 'progress':
      return { ...download, progress: event.progress }
    case 'finished':
      return { status: 'finished', jobId, video, file: event.file, bytes: event.bytes }
    case 'cancelled':
      return {
        status: 'idle',
        note: download.keepPartialFiles
          ? 'The download was stopped. The unfinished files are still in the save folder.'
          : 'The download was stopped and the unfinished files were deleted.',
      }
    case 'failed':
      return {
        status: 'failed',
        video,
        quality,
        failure: event.failure,
        canResume: event.canResume,
      }
  }
}
