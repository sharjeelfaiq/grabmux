import type { Post, Video } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import { useDownloadStore } from './download-store'
import { countParts, ofPart, partsIn, timesOfLongest } from './part-choices'
import { withWishes } from './picture-choices'
import { asOne, photosText } from './post'
import { useQueueStore } from './queue-store'
import { estimatedBytes, extraSoundBytes, sizeText } from './size-text'
import { currentChoice, useVideoStore, videosOf } from './video-store'

/** While something is being downloaded, another video can only wait for its turn. */
export function useDownloadButtons() {
  const state = useVideoStore((video) => video.state)
  const { download, start } = useDownloadStore()
  const { queue, add, addParts, addPost } = useQueueStore()
  const choices = useVideoStore()
  const { quality } = choices
  const sounds = useVideoStore((video) => video.sounds)
  const parts = useVideoStore((video) => video.parts)
  const videos = videosOf(state).filter(({ id }) => parts.includes(id))
  const [video, ...others] = videos
  const isSeveral = others.length > 0
  const { parts: chosen, problem } = partsIn(choices, video?.durationSeconds ?? null)
  const hasParts = !isSeveral && chosen.length > 1
  const count = isSeveral
    ? ` ${countVideos(videos.length)}`
    : hasParts
      ? ` ${countParts(chosen.length)}`
      : ''
  const usual = video && estimatedBytes(withWishes(asOne(videos), choices), quality)
  const each = usual && usual + extraSoundBytes(ofPart(video, choices), quality, sounds)
  const bytes = each && (hasParts ? each * timesOfLongest(chosen, video.durationSeconds) : each)
  return {
    canStart: download.status !== 'running' && !queue?.isRunning,
    isOff: !video || problem !== null || download.status === 'starting',
    startLabel: `Download${count}${bytes ? `, ${sizeText(bytes)}` : ''}`,
    addLabel: `Add${count} to queue`,
    start: async () => {
      if (isSeveral) return addPost(videos, currentChoice(), true)
      if (video && hasParts) return addParts(video, currentChoice(), chosen, true)
      if (video) await start(video, currentChoice())
    },
    add: async () => {
      if (isSeveral) return addPost(videos, currentChoice(), false)
      if (video && hasParts) return addParts(video, currentChoice(), chosen, false)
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

/** What the last action on the queue did. */
export function useAdded(): string | null {
  const added = useQueueStore((state) => state.added)
  const isEmpty = useVideoStore(({ state }) => state.status === 'empty')
  return isEmpty && added ? `Added to the queue: ${added}` : null
}
