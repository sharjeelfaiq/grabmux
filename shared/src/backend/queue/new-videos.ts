import type { QueueState } from '@shared/api'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import { isInQueue } from './queue-store'

interface NewVideo {
  id: string
  title: string
}

/** The videos of these links, with the link as title until they are read. */
export const videosOfLinks = (links: readonly string[]): NewVideo[] =>
  links.flatMap((link) => {
    const check = checkVideoLink(link)
    return check.ok ? { id: check.id, title: check.url } : []
  })

/** Each video once, without those that wait in the queue already. */
export function newVideos(asked: readonly NewVideo[], items: QueueState['items']) {
  const wanted = new Map(asked.map((video) => [video.id, video]))
  const present = new Set(items.filter(isInQueue).map(({ videoId }) => videoId))
  const videos = [...wanted.values()].filter(({ id }) => !present.has(id))
  return { videos, repeated: wanted.size - videos.length }
}
