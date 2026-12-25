import './grabmux'
import type { DownloadEvent, Progress, SavedNote, StartReply, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import type { SubtitleResult } from '@shared/subtitles'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { useUndoStore } from './undo-store'
import { words } from './words'
import { useVideoStore, type DownloadChoice } from './video-store'

export interface RunningDownload {
  status: 'running'
  jobId: string
  video: Video
  choice: DownloadChoice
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
  choice: DownloadChoice
  file: string
  bytes: number
  subtitles?: SubtitleResult
  notes?: SavedNote[]
}
export interface FailedDownload {
  status: 'failed'
  jobId: string
  video: Video
  choice: DownloadChoice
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
  /** Shows this video as if its link had been pasted. A download goes on. */
  showLink: (link: string) => void
  showDownload: () => void
  start: (video: Video, choice: DownloadChoice) => Promise<void>
  mergeAgain: () => Promise<void>
  deleteFiles: () => Promise<void>
  cancel: (keepPartialFiles: boolean) => Promise<void>
  /** Goes back to choosing a video, with the one that was being downloaded. */
  clear: () => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => {
  grabmux.onDownloadEvent((event) => {
    const { download } = get()
    if (download.status === 'running' && download.jobId === event.jobId) {
      if (event.type === 'cancelled' && event.waits) return showInQueue()
      set({ download: afterEvent(download, event) })
      if (event.type === 'cancelled') {
        showVideo(download)
        if (download.keepPartialFiles) offerUndo(download)
      }
    }
  })

  /** Another video may have been chosen in the meantime. */
  const showVideo = ({ video, choice }: { video: Video; choice: DownloadChoice }) => {
    if (get().isAdding) set({ isAdding: false })
    else useVideoStore.getState().showVideo(video, choice)
  }

  /** The download can go on from its files. */
  const offerUndo = ({ video, choice }: RunningDownload) => {
    const undo = async () => {
      useAppStore.getState().openPage('download')
      await get().start(video, choice)
    }
    useUndoStore.getState().offer({ from: 'download', titles: [video.title], undo })
  }

  /** The download waits there for a connection that costs no data. */
  const showInQueue = () => {
    set({ download: { status: 'idle' } })
    if (get().isAdding) return set({ isAdding: false })
    useVideoStore.getState().changeLink('', true)
    if (useAppStore.getState().page === 'download') useAppStore.getState().openPage('queue')
  }

  const begin = async (
    video: Video,
    choice: DownloadChoice,
    ask: () => Promise<StartReply>,
  ): Promise<void> => {
    const { status } = get().download
    if (status === 'starting' || status === 'running') return
    set({ download: { status: 'starting' }, isAdding: false })
    try {
      const reply = await ask()
      if (reply.ok) {
        const { jobId, warnings } = reply
        const job = { jobId, video, choice, warnings }
        set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
      } else if (reply.problem === 'waits') showInQueue()
      else {
        set({ download: { status: 'idle', refusal: reply.message } })
        showVideo({ video, choice })
        // A refusal can mean that the folder has just gone.
        void useAppStore.getState().loadSettings()
      }
    } catch {
      const refusal = 'The download could not be started. Close Grabmux, open it and try again.'
      set({ download: { status: 'idle', refusal } })
      showVideo({ video, choice })
    }
  }

  return {
    download: { status: 'idle' },
    isAdding: false,

    addAnother: () => {
      set({ isAdding: true })
      useVideoStore.getState().changeLink('', true)
    },

    showLink: (link) => {
      set({ isAdding: get().download.status !== 'idle' })
      useVideoStore.getState().changeLink(link, true)
    },

    showDownload: () => set({ isAdding: false }),

    start: (video, choice) =>
      begin(video, choice, () => grabmux.startDownload({ videoId: video.id, ...choice })),

    mergeAgain: async () => {
      const { download } = get()
      if (download.status !== 'failed') return
      const { jobId, video, choice } = download
      await begin(video, choice, () => grabmux.mergeAgain({ jobId }))
    },

    deleteFiles: async () => {
      const { download } = get()
      if (download.status !== 'failed') return
      try {
        await grabmux.deleteFiles({ jobId: download.jobId })
        set({ download: { status: 'idle', note: 'The downloaded files were deleted.' } })
        showVideo(download)
      } catch {
        const refusal = `Some files could not be deleted. They are still ${words.unfinishedPlace}.`
        set({ download: { status: 'idle', refusal } })
        showVideo(download)
      }
    },

    cancel: async (keepPartialFiles) => {
      const { download } = get()
      if (download.status !== 'running' || download.isStopping) return
      set({ download: { ...download, isStopping: true, keepPartialFiles } })
      await grabmux.cancelDownload({ jobId: download.jobId, keepPartialFiles })
    },

    clear: () => {
      const { download } = get()
      set({ download: { status: 'idle' } })
      if ('video' in download) showVideo(download)
    },
  }
})

function afterEvent(download: RunningDownload, event: DownloadEvent): DownloadState {
  const { jobId, video, choice } = download
  switch (event.type) {
    case 'progress':
      return { ...download, progress: event.progress }
    case 'finished': {
      const { file, bytes, subtitles, notes } = event
      return { status: 'finished', jobId, video, choice, file, bytes, subtitles, notes }
    }
    case 'cancelled':
      return {
        status: 'idle',
        note: download.keepPartialFiles
          ? `The download was stopped. The unfinished files are still ${words.unfinishedPlace}.`
          : 'The download was stopped and the unfinished files were deleted.',
      }
    case 'failed': {
      const { failure, canResume, canMergeAgain } = event
      return { status: 'failed', jobId, video, choice, failure, canResume, canMergeAgain }
    }
  }
}

/** Leaves the finished download, and waits for the link of another video. */
export function saveAnotherVideo(): void {
  useDownloadStore.getState().clear()
  useVideoStore.getState().changeLink('', true)
}
