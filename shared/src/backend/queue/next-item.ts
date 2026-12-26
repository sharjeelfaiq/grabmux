import type { SavedQueueItem } from './queue-store'

interface Turn {
  /** The waiting download that runs next. */
  next?: SavedQueueItem
  /** The first one that could run if the connection cost no data. Only when there is no next. */
  held?: SavedQueueItem
}

/**
 * Whose turn it is. Everything that can hold a download back is decided here, so the queue itself
 * only runs what it is given.
 */
export function whoseTurn(
  items: readonly SavedQueueItem[],
  isStarted: (item: SavedQueueItem) => boolean,
  mayDownload: (id: number) => boolean,
  isBlocked: (videoId: string) => boolean,
): Turn {
  const started = items.filter(
    (item) => item.state === 'waiting' && isStarted(item) && !isBlocked(item.videoId),
  )
  const next = started.find(({ id }) => mayDownload(id))
  return next ? { next } : { held: started[0] }
}
