import type { DownloadEvent, Progress, StartReply, Video } from '@shared/api'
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
  jobId: string
  video: Video
  quality: QualityChoice
  failure: Failure
  canResume: boolean
  canMergeAgain: boolean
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
  mergeAgain: () => Promise<void>
  deleteFiles: () => Promise<void>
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

  const begin = async (
    video: Video,
    quality: QualityChoice,
    ask: () => Promise<StartReply>,
  ): Promise<void> => {
    const { status } = get().download
    if (status === 'starting' || status === 'running') return
    set({ download: { status: 'starting' } })
    try {
      const reply = await ask()
      if (reply.ok) {
        const { jobId, warnings } = reply
        const job = { jobId, video, quality, warnings }
        set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
      } else {
        set({ download: { status: 'idle', refusal: reply.message } })
        // A refusal can mean that the folder has just gone.
        void useAppStore.getState().loadSettings()
      }
    } catch {
      const refusal = 'The download could not be started. Close Grabmux, open it and try again.'
      set({ download: { status: 'idle', refusal } })
    }
  }

  return {
    download: { status: 'idle' },

    start: (video, quality) =>
      begin(video, quality, () => window.grabmux.startDownload({ videoId: video.id, quality })),

    mergeAgain: async () => {
      const { download } = get()
      if (download.status !== 'failed') return
      const { jobId, video, quality } = download
      await begin(video, quality, () => window.grabmux.mergeAgain({ jobId }))
    },

    deleteFiles: async () => {
      const { download } = get()
      if (download.status !== 'failed') return
      try {
        await window.grabmux.deleteFiles({ jobId: download.jobId })
        set({ download: { status: 'idle', note: 'The downloaded files were deleted.' } })
      } catch {
        const refusal = 'Some files could not be deleted. They are still in the save folder.'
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
    case 'failed': {
      const { failure, canResume, canMergeAgain } = event
      return { status: 'failed', jobId, video, quality, failure, canResume, canMergeAgain }
    }
  }
}
