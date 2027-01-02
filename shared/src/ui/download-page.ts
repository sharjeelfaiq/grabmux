import type { Post, Video } from '@shared/api'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useStarting } from '@shared/ui/downloads/starting'
import { hasNothing, isAlone } from '@shared/ui/video/extra-choices'
import { countParts, ofPart, partsIn, timesOfLongest } from '@shared/ui/parts/part-choices'
import { withWishes } from '@shared/ui/video/picture-choices'
import { asOne, countItems, postTitle, restText } from '@shared/ui/sites/post'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { estimatedBytes, extraSoundBytes, sizeText } from '@shared/ui/video/size-text'
import { countFiles } from '@shared/facts/parts/split'
import { splitIn } from '@shared/ui/parts/split-choices'
import { currentChoice, useVideoStore, videosOf } from '@shared/ui/video/video-store'

export const STARTING = 'Starting...'

/** While something is being downloaded, another video can only wait for its turn. */
export function useDownloadButtons() {
  const state = useVideoStore((video) => video.state)
  const { download, start } = useDownloadStore()
  const { queue, add, addParts, addPost } = useQueueStore()
  const { pressed, isSlow, press } = useStarting()
  const choices = useVideoStore()
  const { quality } = choices
  const sounds = useVideoStore((video) => video.sounds)
  const parts = useVideoStore((video) => video.parts)
  const videos = videosOf(state).filter(({ id }) => parts.includes(id))
  const [video, ...others] = videos
  const isSeveral = others.length > 0
  const isOnlyFiles = isAlone(choices, isSeveral ? null : video)
  const isOnlyPhotos = videos.every(({ isPhoto }) => isPhoto)
  const { parts: chosen, problem } = partsIn(choices, video?.durationSeconds ?? null)
  const hasParts = !isSeveral && !isOnlyFiles && chosen.length > 1
  const count = isSeveral
    ? ` ${countItems(videos)}`
    : hasParts
      ? ` ${countParts(chosen.length)}`
      : ''
  const split = video && !isSeveral && !isOnlyFiles ? splitIn(video, choices) : null
  const usual =
    video &&
    !isOnlyFiles &&
    !isOnlyPhotos &&
    estimatedBytes(withWishes(asOne(videos), choices), quality)
  const each = usual && usual + extraSoundBytes(ofPart(video, choices), quality, sounds)
  const times = hasParts ? timesOfLongest(chosen, video?.durationSeconds ?? null) : 1
  const isLive = video?.isLive === true && !isSeveral
  const canStart = pressed === 'start' || (download.status !== 'running' && !queue?.isRunning)
  const bytes = each && each * (split?.times ?? times)
  /** The size of one file stands beside its quality. */
  const isMore = split !== null || isSeveral || hasParts || each !== usual
  return {
    canStart,
    isOff:
      !video ||
      (isLive && !canStart) ||
      (problem !== null && !isOnlyFiles) ||
      !!split?.problem ||
      (isOnlyFiles && hasNothing(choices)) ||
      (download.status === 'starting' && !pressed),
    /** The button that was pressed. It keeps its look, because the answer is not a no. */
    pressed,
    /** For a screen reader, which hears it once. */
    news: isSlow ? 'Starting' : '',
    startLabel:
      isSlow && pressed === 'start'
        ? STARTING
        : isLive
          ? 'Record from now'
          : isOnlyFiles && !isSeveral
            ? `Download ${countFiles(choices.extras.length + choices.languages.length)}`
            : `Download${split ? ` ${countFiles(split.files)}` : count}${isMore && bytes ? `, ${sizeText(bytes)}` : ''}`,
    /** Later the stream would be another one, so it cannot wait. */
    addLabel: isLive ? null : isSlow && pressed === 'add' ? 'Adding...' : `Add${count} to queue`,
    /** What is asked first belongs to the start too. */
    start: (first?: () => Promise<unknown>) =>
      press('start', async () => {
        await first?.()
        if (isSeveral) return addPost(videos, currentChoice(), true)
        if (video && hasParts) return addParts(video, currentChoice(), chosen, true)
        if (video) await start(video, currentChoice())
      }),
    add: () =>
      press('add', async () => {
        if (isSeveral) return addPost(videos, currentChoice(), false)
        if (video && hasParts) return addParts(video, currentChoice(), chosen, false)
        if (video) await add(video, currentChoice())
      }),
  }
}

/** What the page says about the video that was read, or about a post with several. */
export function useReadVideo(video: Video, post: Post | undefined) {
  const parts = useVideoStore((state) => state.parts)
  const chosen = post?.videos.filter(({ id }) => parts.includes(id)) ?? []
  const several = post && post.videos.length > 1 ? post : null
  return {
    several,
    /** A single stream that is still running, or a single video or photo. */
    isLive: !several && video.isLive === true,
    isFinished: !several && !video.isLive,
    label: several ? postTitle(several) : video.isPhoto ? 'Photo' : 'Video',
    rest: post ? restText(post) : null,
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
