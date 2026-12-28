import '@shared/ui/common/grabmux'
import type {
  DownloadEvent,
  Progress,
  QueueState,
  SavedNote,
  StartReply,
  UnfinishedList,
  Video,
} from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { shownTitle } from '@shared/facts/files/video-name'
import { linkTo } from '@shared/facts/sites/video-link'
import type { SubtitleResult } from '@shared/facts/text/subtitles'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { useUndoStore } from '@shared/ui/common/undo-store'
import { videoOfRecording } from '@shared/ui/live/live'
import { words } from '@shared/ui/common/words'
import { useVideoStore, type DownloadChoice } from '@shared/ui/video/video-store'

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
  /** How many, if the video was split into its chapters. */
  files?: number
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
  | {
      status: 'idle'
      /** Why it could not start. The video is still there to choose something else. */
      refusal?: string
      /** What became of the last one. */
      note?: string
      /** The one that the user has stopped, to choose again. */
      stopped?: { video: Video; choice: DownloadChoice }
    }
  | { status: 'starting' }
  | RunningDownload
  | FinishedDownload
  | FailedDownload

/** What people see as its title: that of the site, or the name that the user gave it. */
export const titleOf = ({ video, choice }: { video: Video; choice: DownloadChoice }): string =>
  shownTitle({ title: video.title, quality: choice.quality })

interface DownloadStore {
  download: DownloadState
  start: (video: Video, choice: DownloadChoice) => Promise<void>
  mergeAgain: () => Promise<void>
  deleteFiles: () => Promise<void>
  cancel: (keepPartialFiles: boolean) => Promise<void>
  /** Ends the recording of a stream, which is saved then. */
  finishRecording: () => Promise<void>
  /** Saves a recording that did not come to its end. Answers with a problem or null. */
  saveRecording: (item: UnfinishedList[number]) => Promise<string | null>
  /** Shows a recording that Grabmux began by itself. */
  follow: (recording: NonNullable<QueueState['recording']>) => void
  /** After a failure. What was recorded of a stream is only saved again. */
  tryAgain: () => Promise<void>
  /** Goes back to choosing, with the video that was not saved or was stopped. */
  goBack: () => void
  /** The user has seen how the download ended. */
  close: () => void
}

export const useDownloadStore = create<DownloadStore>((set, get) => {
  grabmux.onDownloadEvent((event) => {
    const { download } = get()
    if (download.status === 'running' && download.jobId === event.jobId) {
      // It waits in the queue for a connection that costs no data.
      if (event.type === 'cancelled' && event.waits) return set({ download: { status: 'idle' } })
      set({ download: afterEvent(download, event) })
      if (event.type === 'cancelled' && download.keepPartialFiles) offerUndo(download)
    }
  })

  const showVideo = ({ video, choice }: { video: Video; choice: DownloadChoice }) => {
    const { showVideo, changeLink } = useVideoStore.getState()
    // The stream may have ended since.
    if (video.isLive) changeLink(linkTo(video.id), true)
    else showVideo(video, choice)
  }

  /** The download can go on from its files. */
  const offerUndo = (download: RunningDownload) => {
    const undo = () => get().start(download.video, download.choice)
    useUndoStore.getState().offer({ from: 'download', titles: [titleOf(download)], undo })
  }

  const begin = async (
    video: Video,
    choice: DownloadChoice,
    ask: () => Promise<StartReply>,
  ): Promise<void> => {
    const { status } = get().download
    if (status === 'starting' || status === 'running') return
    set({ download: { status: 'starting' } })
    const closeVideo = closerOfVideo()
    try {
      const reply = await ask()
      if (reply.ok) {
        const { jobId, warnings } = reply
        const job = { jobId, video, choice, warnings }
        set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
        closeVideo()
      } else if (reply.problem === 'waits') {
        // It is in the queue, until there is a connection that costs no data.
        set({ download: { status: 'idle' } })
        closeVideo()
      } else if (get().download.status === 'starting') {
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
      } catch {
        const note = `Some files could not be deleted. They are still ${words.unfinishedPlace}.`
        set({ download: { status: 'idle', note } })
      }
    },

    cancel: async (keepPartialFiles) => {
      const { download } = get()
      if (download.status !== 'running' || download.isStopping) return
      set({ download: { ...download, isStopping: true, keepPartialFiles } })
      await grabmux.cancelDownload({ jobId: download.jobId, keepPartialFiles })
    },

    finishRecording: async () => {
      const { download } = get()
      if (download.status !== 'running' || download.isStopping) return
      set({ download: { ...download, isStopping: true, keepPartialFiles: false } })
      await grabmux.finishRecording({ jobId: download.jobId })
    },

    saveRecording: async (item) => {
      const before = get().download
      if (before.status === 'starting' || before.status === 'running') return null
      set({ download: { status: 'starting' } })
      const { id, quality } = item
      const reply = await grabmux.saveRecording({ id }).catch(() => null)
      if (!reply?.ok) {
        set({ download: before })
        return reply?.message ?? 'The recording could not be saved. Try it again.'
      }
      const { jobId, warnings } = reply
      const job = { jobId, video: videoOfRecording(item), choice: { quality }, warnings }
      set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
      return null
    },

    follow: ({ jobId, video, quality }) => {
      const { download } = get()
      if ('jobId' in download && download.jobId === jobId) return
      const job = { jobId, video, choice: { quality }, warnings: [] }
      set({ download: { status: 'running', ...job, progress: null, isStopping: false } })
    },

    tryAgain: async () => {
      const { download, start, mergeAgain } = get()
      if (download.status !== 'failed') return
      const { video, choice, canMergeAgain } = download
      await (video.isLive && canMergeAgain ? mergeAgain() : start(video, choice))
    },

    goBack: () => {
      const { download } = get()
      set({ download: { status: 'idle' } })
      if ('video' in download) showVideo(download)
      else if (download.status === 'idle' && download.stopped) showVideo(download.stopped)
    },

    close: () => set({ download: { status: 'idle' } }),
  }
})

/** Whether a download runs. The answer to one that was just asked for decides it. */
export function isDownloadRunning(): Promise<boolean> {
  return new Promise((tell) => {
    const look = ({ download: { status } }: DownloadStore) => {
      if (status === 'starting') return
      stop()
      tell(status === 'running')
    }
    const stop = useDownloadStore.subscribe(look)
    look(useDownloadStore.getState())
  })
}

/** Closes the video that is shown now, unless the user has pasted something else meanwhile. */
function closerOfVideo(): () => void {
  const before = useVideoStore.getState()
  return () => {
    const { link, state, changeLink } = useVideoStore.getState()
    if (link === before.link && state.status === before.state.status) changeLink('', true)
  }
}

function afterEvent(download: RunningDownload, event: DownloadEvent): DownloadState {
  const { jobId, video, choice } = download
  switch (event.type) {
    case 'progress':
      return { ...download, progress: event.progress }
    case 'finished': {
      const { file, bytes, files, subtitles, notes } = event
      return { status: 'finished', jobId, video, choice, file, bytes, files, subtitles, notes }
    }
    case 'cancelled':
      if (video.isLive)
        return { status: 'idle', note: 'The recording was stopped. Nothing was saved.' }
      return {
        status: 'idle',
        stopped: { video, choice },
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
