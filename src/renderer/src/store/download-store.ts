import type { DownloadEvent, Progress, StartReply, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { useVideoStore } from './video-store'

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
  quality: QualityChoice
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
  /** The user is choosing another video, so the download is only mentioned. */
  isAdding: boolean
  addAnother: () => void
  showDownload: () => void
  start: (video: Video, quality: QualityChoice) => Promise<void>
  mergeAgain: () => Promise<void>
  deleteFiles: () => Promise<void>
  cancel: (keepPartialFiles: boolean) => Promise<void>
  /** Goes back to choosing a video, with the one that was being downloaded. */
  clear: () => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => {
  window.grabmux.onDownloadEvent((event) => {
    const { download } = get()
    if (download.status === 'running' && download.jobId === event.jobId) {
      set({ download: afterEvent(download, event) })
      if (event.type === 'cancelled') showVideo(download)
    }
  })

  /** Another video may have been chosen in the meantime. */
  const showVideo = ({ video, quality }: { video: Video; quality: QualityChoice }) => {
    if (get().isAdding) set({ isAdding: false })
    else useVideoStore.getState().showVideo(video, quality)
  }

  const begin = async (
    video: Video,
    quality: QualityChoice,
    ask: () => Promise<StartReply>,
  ): Promise<void> => {
    const { status } = get().download
    if (status === 'starting' || status === 'running') return
    set({ download: { status: 'starting' }, isAdding: false })
    try {
      const reply = await ask()
      if (reply.ok) {
        const { jobId, warnings } = reply
        const job = { jobId, video, quality, warnings }
        set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
      } else {
        set({ download: { status: 'idle', refusal: reply.message } })
        showVideo({ video, quality })
        // A refusal can mean that the folder has just gone.
        void useAppStore.getState().loadSettings()
      }
    } catch {
      const refusal = 'The download could not be started. Close Grabmux, open it and try again.'
      set({ download: { status: 'idle', refusal } })
      showVideo({ video, quality })
    }
  }

  return {
    download: { status: 'idle' },
    isAdding: false,

    addAnother: () => {
      set({ isAdding: true })
      useVideoStore.getState().changeLink('', true)
    },

    showDownload: () => set({ isAdding: false }),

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
        showVideo(download)
      } catch {
        const refusal = 'Some files could not be deleted. They are still in the save folder.'
        set({ download: { status: 'idle', refusal } })
        showVideo(download)
      }
    },

    cancel: async (keepPartialFiles) => {
      const { download } = get()
      if (download.status !== 'running' || download.isStopping) return
      set({ download: { ...download, isStopping: true, keepPartialFiles } })
      await window.grabmux.cancelDownload({ jobId: download.jobId, keepPartialFiles })
    },

    clear: () => {
      const { download } = get()
      set({ download: { status: 'idle' } })
      if ('video' in download) showVideo(download)
    },
  }
})

function afterEvent(download: RunningDownload, event: DownloadEvent): DownloadState {
  const { jobId, video, quality } = download
  switch (event.type) {
    case 'progress':
      return { ...download, progress: event.progress }
    case 'finished':
      return { status: 'finished', jobId, video, quality, file: event.file, bytes: event.bytes }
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
