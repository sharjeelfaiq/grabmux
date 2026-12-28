import '@shared/ui/common/grabmux'
import type {
  Progress,
  QueueAddLinksReply,
  QueueAddReply,
  QueueSaveReply,
  QueueState,
  RequestInput,
  Video,
} from '@shared/api'
import { create } from 'zustand'
import { countVideos } from '@shared/common/count-videos'
import type { Part } from '@shared/facts/parts/part'
import { usualSubtitlesIn } from '@shared/ui/video/choices'
import { isDownloadRunning, titleOf, useDownloadStore } from '@shared/ui/downloads/download-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { countParts } from '@shared/ui/parts/part-choices'
import { useUndoStore } from '@shared/ui/common/undo-store'
import { useVideoStore, type DownloadChoice } from '@shared/ui/video/video-store'

type Recording = QueueState['recording']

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
  /** Adds several parts of a video, each as a file of its own, or saves them at once. */
  addParts: (video: Video, choice: DownloadChoice, parts: Part[], start: boolean) => Promise<void>
  /** Adds several videos of a post, or saves them at once. */
  addPost: (videos: Video[], choice: DownloadChoice, start: boolean) => Promise<void>
  /** Adds videos without reading them first, with this preset or with the usual choices. */
  addLinks: (links: string[], preset?: string | null, group?: string) => Promise<void>
  /** Adds the chosen videos of a list as one group. */
  addList: (list: RequestInput<'queue:add-list'>) => Promise<void>
  /** Does something with a whole list. */
  changeGroup: (input: RequestInput<'queue:group'>) => Promise<void>
  /** Saves a video with the usual choices, without waiting until it was read. */
  saveLink: (link: string) => Promise<void>
  start: () => Promise<void>
  /** Goes on with what was cut off, or only closes the message. */
  endCutOff: (goesOn: boolean) => Promise<void>
  /** Downloads one that waits, although the connection can cost data. */
  allowData: (id: number) => Promise<void>
  move: (input: RequestInput<'queue:move'>) => Promise<void>
  remove: (id: number) => Promise<void>
  retry: (id: number) => Promise<void>
  cancel: (input: RequestInput<'queue:cancel'>) => Promise<void>
}

export const useQueueStore = create<QueueStore>((set) => {
  let reports = 0
  grabmux.onQueueChange((queue) => {
    reports++
    set({ queue })
  })
  grabmux.onDownloadEvent((event) => {
    if (event.type !== 'progress') return
    set({ progress: { jobId: event.jobId, report: event.progress } })
  })

  // It was about the video that is not shown any more.
  useVideoStore.subscribe(({ state }, before) => {
    if (state.status !== before.state.status) set({ problem: null })
  })

  /** The list shows what is in it, so this is only news for a moment. */
  const say = (added: string) => {
    set({ added })
    setTimeout(() => set((now) => (now.added === added ? { added: null } : now)), 8000)
  }

  const change = async (ask: () => Promise<QueueState>): Promise<void> => {
    const before = reports
    try {
      const queue = await ask()
      // A report that came first is newer, like one of a queue that has stopped at once.
      set({ problem: null, ...(reports === before && { queue }) })
    } catch {
      set({ problem: 'The queue could not be changed. Close Grabmux, open it and try again.' })
    }
  }
  const start = () => change(() => grabmux.startQueue())

  const itemOf = (id: number) =>
    useQueueStore.getState().queue?.items.find((item) => item.id === id)
  /** The user can have it back for a moment. */
  const offerUndo = (title: string | undefined) => {
    if (title === undefined || useQueueStore.getState().problem) return
    const undo = () => change(() => grabmux.restoreQueue())
    useUndoStore.getState().offer({ from: 'queue', titles: [title], undo })
  }

  /** The user is already downloading, so what was added simply takes its turn. */
  const goOn = async () => {
    const isDownloading = await isDownloadRunning()
    const { queue } = useQueueStore.getState()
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
    say(added)
    useVideoStore.getState().changeLink('', true)
    return true
  }

  /** Adds videos that were not read yet. */
  const addNew = async (ask: () => Promise<QueueAddLinksReply>) => {
    let added = 0
    let repeated = 0
    await change(async () => {
      const reply = await ask()
      ;({ added, repeated } = reply)
      return reply.queue
    })
    if (useQueueStore.getState().problem) return
    if (added === 0) return set({ problem: 'All of these videos are already in the queue.' })
    const already = repeated > 0 ? `. Already there: ${repeated}` : ''
    say(`${countVideos(added)}${already}`)
    useVideoStore.getState().changeLink('', true)
    await goOn()
  }

  return {
    queue: null,
    progress: null,
    added: null,
    problem: null,
    load: () => change(() => grabmux.getQueue()),
    start,
    endCutOff: (goesOn) => change(() => grabmux.endCutOff({ goesOn })),

    add: async (video, choice) => {
      const ask = () => grabmux.addToQueue({ videoId: video.id, ...choice })
      if (await addKnown(ask, titleOf({ video, choice }))) await goOn()
    },

    addParts: async (video, choice, parts, start) => {
      const ask = () => grabmux.addToQueue({ videoId: video.id, ...choice, parts, start })
      if (
        (await addKnown(ask, `${countParts(parts.length)} of ${titleOf({ video, choice })}`)) &&
        !start
      ) {
        await goOn()
      }
    },

    addPost: async (videos, choice, start) => {
      const videoIds = videos.map(({ id }) => id)
      const ask = () =>
        grabmux.addPostToQueue({
          videoIds,
          quality: choice.quality,
          subtitles: usualSubtitlesIn(choice),
          start,
        })
      if ((await addKnown(ask, countVideos(videos.length))) && !start) await goOn()
    },

    addLinks: (links, preset, group) =>
      addNew(() =>
        grabmux.addLinksToQueue({ links, ...(preset && { preset }), ...(group && { group }) }),
      ),
    addList: (list) => addNew(() => grabmux.addListToQueue(list)),

    changeGroup: async (input) => {
      const { queue } = useQueueStore.getState()
      const name = queue?.groups.find(({ id }) => id === input.groupId)?.name
      const failed = queue?.items.filter(
        ({ groupId, state }) => groupId === input.groupId && state === 'failed',
      )
      await change(() => grabmux.changeGroup(input))
      if (input.action !== 'remove') return
      for (const { videoId } of failed ?? []) await useHistoryStore.getState().forgetFailed(videoId)
      offerUndo(name)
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
      if (outcome === 'waiting') {
        say('your video. It is saved after the download that is running')
      }
    },

    allowData: (id) => change(() => grabmux.allowData({ id })),
    move: (input) => change(() => grabmux.moveInQueue(input)),
    remove: async (id) => {
      const item = itemOf(id)
      await change(() => grabmux.removeFromQueue({ id }))
      if (item?.state === 'failed') await useHistoryStore.getState().forgetFailed(item.videoId)
      offerUndo(item?.title)
    },
    retry: (id) => change(() => grabmux.retryInQueue({ id })),
    cancel: async (input) => {
      const title = itemOf(input.id)?.title
      await change(() => grabmux.cancelInQueue(input))
      // The user decided about deleted files in a question.
      if (input.keepPartialFiles) offerUndo(title)
    },
  }
})

let followed: string | undefined
/** Grabmux waited for this stream and records it now. */
const follow = (recording: Recording) => {
  // The user may have closed what was said about its end.
  if (!recording || recording.jobId === followed) return
  followed = recording.jobId
  useDownloadStore.getState().follow(recording)
}
useQueueStore.subscribe(({ queue }) => follow(queue?.recording))
