import { checkVideoLink } from '@shared/video-link'
import { isInQueue, type SavedQueueItem } from './queue-store'

/** Which videos of a pasted list are not in the queue yet, each one once. */
export function newVideos(
  links: readonly string[],
  items: readonly Pick<SavedQueueItem, 'videoId' | 'state'>[],
): { videos: { id: string; title: string }[]; repeated: number } {
  const present = new Set(items.filter(isInQueue).map(({ videoId }) => videoId))
  const wanted = new Map(
    links.map(checkVideoLink).flatMap((link) => (link.ok ? [[link.id, link.url]] : [])),
  )
  // The link stands in for the title until the video is read.
  const videos = [...wanted]
    .filter(([id]) => !present.has(id))
    .map(([id, title]) => ({ id, title }))
  return { videos, repeated: wanted.size - videos.length }
}
