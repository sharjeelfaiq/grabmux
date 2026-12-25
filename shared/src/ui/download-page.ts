import type { Post, QueueState, Video } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { explain } from '@shared/failures'
import { useAppStore } from './app-store'
import { useDownloadStore } from './download-store'
import { asOne, photosText } from './post'
import { useQueueStore } from './queue-store'
import { currentChoice, useVideoStore, videosOf } from './video-store'

/** While something is being downloaded, another video can only wait for its turn. */
export function useDownloadButtons() {
  const state = useVideoStore((video) => video.state)
  const { download, start } = useDownloadStore()
  const { queue, add, addPost } = useQueueStore()
  const parts = useVideoStore((video) => video.parts)
  const isBusy = download.status === 'running' || download.status === 'failed'
  const videos = videosOf(state).filter(({ id }) => parts.includes(id))
  const [video, ...others] = videos
  const isSeveral = others.length > 0
  const count = isSeveral ? ` ${countVideos(videos.length)}` : ''
  return {
    canStart: !isBusy && !queue?.isRunning,
    isOff: !video || download.status === 'starting',
    startLabel: `Download${count}`,
    addLabel: `Add${count} to queue`,
    start: async () => {
      if (isSeveral) return addPost(videos, currentChoice(), true)
      if (video) await start(video, currentChoice())
    },
    add: async () => {
      if (isSeveral) return addPost(videos, currentChoice(), false)
      if (video) await add(video, currentChoice())
    },
  }
}

/** What the page says about the video that was read, or about a post with several. */
export function useReadVideo(video: Video, post: Post | undefined) {
  const parts = useVideoStore((state) => state.parts)
  const chosen = post?.videos.filter(({ id }) => parts.includes(id)) ?? []
  return {
    several: post && post.videos.length > 1 ? post : null,
    photos: post ? photosText(post) : null,
    /** Its qualities are the choices for all of them. */
    chosen: chosen.length > 0 ? asOne(chosen) : video,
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
