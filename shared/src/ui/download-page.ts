import type { QueueState } from '@shared/api'
import { explain } from '@shared/failures'
import { useAppStore } from './app-store'
import { useDownloadStore } from './download-store'
import { useQueueStore } from './queue-store'
import { useVideoStore } from './video-store'

/** While something is being downloaded, another video can only wait for its turn. */
export function useDownloadButtons() {
  const state = useVideoStore((video) => video.state)
  const { download, start } = useDownloadStore()
  const { queue, add } = useQueueStore()
  const isBusy = download.status === 'running' || download.status === 'failed'
  const video = state.status === 'ready' ? state.video : undefined
  return {
    video,
    start,
    add,
    canStart: !isBusy && !queue?.isRunning,
    isOff: !video || download.status === 'starting',
  }
}

/** Without waiting videos, the reason for the stop does not matter any more. */
const hasStopped = (queue: QueueState | null) =>
  Boolean(queue?.stop && queue.items.some(({ state }) => state === 'waiting'))

interface PageNotice {
  text: string
  button: string
  open: () => void
}

/** What the user should know while choosing a video. */
export function useNotices() {
  const { download, isAdding, showDownload } = useDownloadStore()
  const { queue, added, problem } = useQueueStore()
  const isEmpty = useVideoStore(({ state }) => state.status === 'empty')
  const openPage = useAppStore((state) => state.openPage)
  const showQueue = { button: 'Show queue', open: () => openPage('queue') }
  const notices: PageNotice[] = []
  if (isAdding && 'video' in download) {
    const { title } = download.video
    const text = {
      running: `Downloading: ${title}`,
      finished: `Saved and checked: ${title}`,
      failed: `Not saved: ${title}`,
    }[download.status]
    notices.push({ text, button: 'Show download', open: showDownload })
  }
  if (queue?.stop && hasStopped(queue)) {
    const text = `The queue stopped: ${explain(queue.stop.failure.kind, queue.stop.failure.site).title}`
    notices.push({ text, ...showQueue })
  }
  return {
    added: isEmpty && added ? `Added to the queue: ${added}` : null,
    // A stopped queue already has this button among the notices.
    showQueue: hasStopped(queue) ? null : showQueue,
    notices,
    problem,
  }
}
