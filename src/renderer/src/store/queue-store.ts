import type { Progress, QueueState, RequestInput, Video } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useDownloadStore } from './download-store'
import { useVideoStore } from './video-store'

interface QueueStore {
  /** Null until the backend has answered. */
  queue: QueueState | null
  /** The latest report of the queued download that is running. */
  progress: { jobId: string; report: Progress } | null
  /** The title of the video that was added last. */
  added: string | null
  /** Why the last action did not work. */
  problem: string | null
  load: () => Promise<void>
  add: (video: Video, quality: QualityChoice) => Promise<void>
  start: () => Promise<void>
  move: (input: RequestInput<'queue:move'>) => Promise<void>
  remove: (id: number) => Promise<void>
  cancel: (input: RequestInput<'queue:cancel'>) => Promise<void>
}

export const useQueueStore = create<QueueStore>((set) => {
  window.grabmux.onQueueChange((queue) => set({ queue }))
  window.grabmux.onDownloadEvent((event) => {
    if (event.type !== 'progress') return
    set({ progress: { jobId: event.jobId, report: event.progress } })
  })

  const change = async (ask: () => Promise<QueueState>): Promise<void> => {
    try {
      set({ queue: await ask(), problem: null })
    } catch {
      set({ problem: 'The queue could not be changed. Close Grabmux, open it and try again.' })
    }
  }
  const start = () => change(() => window.grabmux.startQueue())

  return {
    queue: null,
    progress: null,
    added: null,
    problem: null,
    load: () => change(() => window.grabmux.getQueue()),
    start,

    add: async (video, quality) => {
      let refusal: string | undefined
      await change(async () => {
        const reply = await window.grabmux.addToQueue({ videoId: video.id, quality })
        if (reply.ok) return reply.queue
        refusal = reply.message
        return window.grabmux.getQueue()
      })
      if (refusal) set({ problem: refusal })
      const { problem, queue } = useQueueStore.getState()
      if (problem) return
      set({ added: video.title })
      useVideoStore.getState().changeLink('', true)
      // The user is already downloading, so the new one simply takes its turn.
      const isDownloading = useDownloadStore.getState().download.status === 'running'
      if (isDownloading && !queue?.isRunning && !queue?.stop) await start()
    },

    move: (input) => change(() => window.grabmux.moveInQueue(input)),
    remove: (id) => change(() => window.grabmux.removeFromQueue({ id })),
    cancel: (input) => change(() => window.grabmux.cancelInQueue(input)),
  }
})
