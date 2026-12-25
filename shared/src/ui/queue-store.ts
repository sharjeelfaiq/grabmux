import './grabmux'
import type {
  Progress,
  QueueAddReply,
  QueueSaveReply,
  QueueState,
  RequestInput,
  Video,
} from '@shared/api'
import { create } from 'zustand'
import { countVideos } from '@shared/count-videos'
import { useAppStore } from './app-store'
import { useDownloadStore } from './download-store'
import { useVideoStore, type DownloadChoice } from './video-store'

interface QueueStore {
  /** Null until the backend has answered. */
  queue: QueueState | null
  /** The latest report of the queued download that is running. */
  progress: { jobId: string; report: Progress } | null
  /** What was added last: a title, or how many videos. */
  added: string | null
  /** Why the last action did not work. */
  problem: string | null
  load: () => Promise<void>
  add: (video: Video, choice: DownloadChoice) => Promise<void>
  /** Adds several videos of a post, or saves them at once. */
  addPost: (videos: Video[], choice: DownloadChoice, start: boolean) => Promise<void>
  /** Adds videos without reading them first. */
  addLinks: (links: string[]) => Promise<void>
  /** Saves a video with the usual choices, without waiting until it was read. */
  saveLink: (link: string) => Promise<void>
  start: () => Promise<void>
  /** Downloads one that waits, although the connection can cost data. */
  allowData: (id: number) => Promise<void>
  move: (input: RequestInput<'queue:move'>) => Promise<void>
  remove: (id: number) => Promise<void>
  retry: (id: number) => Promise<void>
  cancel: (input: RequestInput<'queue:cancel'>) => Promise<void>
}

export const useQueueStore = create<QueueStore>((set) => {
  grabmux.onQueueChange((queue) => set({ queue }))
  grabmux.onDownloadEvent((event) => {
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
  const start = () => change(() => grabmux.startQueue())

  /** The user is already downloading, so what was added simply takes its turn. */
  const goOn = async () => {
    const { queue } = useQueueStore.getState()
    const isDownloading = useDownloadStore.getState().download.status === 'running'
    if (isDownloading && !queue?.isRunning && !queue?.stop) await start()
  }

  /** Adds what was read before. Answers whether that worked. */
  const addKnown = async (ask: () => Promise<QueueAddReply>, added: string) => {
    let refusal: string | undefined
    await change(async () => {
      const reply = await ask()
      if (reply.ok) return reply.queue
      refusal = reply.message
      return grabmux.getQueue()
    })
    if (refusal) set({ problem: refusal })
    if (useQueueStore.getState().problem) return false
    set({ added })
    useVideoStore.getState().changeLink('', true)
    return true
  }

  return {
    queue: null,
    progress: null,
    added: null,
    problem: null,
    load: () => change(() => grabmux.getQueue()),
    start,

    add: async (video, choice) => {
      const ask = () => grabmux.addToQueue({ videoId: video.id, ...choice })
      if (await addKnown(ask, video.title)) await goOn()
    },

    addPost: async (videos, { quality }, start) => {
      const videoIds = videos.map(({ id }) => id)
      const ask = () => grabmux.addPostToQueue({ videoIds, quality, start })
      if (!(await addKnown(ask, countVideos(videos.length)))) return
      if (start) useAppStore.getState().openPage('queue')
      else await goOn()
    },

    addLinks: async (links) => {
      let added = 0
      let repeated = 0
      await change(async () => {
        const reply = await grabmux.addLinksToQueue({ links })
        ;({ added, repeated } = reply)
        return reply.queue
      })
      if (useQueueStore.getState().problem) return
      if (added === 0) return set({ problem: 'All of these videos are already in the queue.' })
      const already = repeated > 0 ? `. Already there: ${repeated}` : ''
      set({ added: `${countVideos(added)}${already}` })
      useVideoStore.getState().changeLink('', true)
      await goOn()
    },

    saveLink: async (link) => {
      let outcome: QueueSaveReply['outcome'] | undefined
      await change(async () => {
        const reply = await grabmux.saveLink({ link })
        ;({ outcome } = reply)
        return reply.queue
      })
      if (!outcome) return
      if (outcome === 'present') return set({ problem: 'This video is already being saved.' })
      // The details go on being read for the queue.
      useVideoStore.getState().changeLink('', true)
      if (outcome === 'started') useAppStore.getState().openPage('queue')
      else set({ added: 'your video. It is saved after the download that is running' })
    },

    allowData: (id) => change(() => grabmux.allowData({ id })),
    move: (input) => change(() => grabmux.moveInQueue(input)),
    remove: (id) => change(() => grabmux.removeFromQueue({ id })),
    retry: (id) => change(() => grabmux.retryInQueue({ id })),
    cancel: (input) => change(() => grabmux.cancelInQueue(input)),
  }
})
