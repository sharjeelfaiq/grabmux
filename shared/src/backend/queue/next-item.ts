import type { SavedQueueItem } from './queue-store'

/**
 * The waiting download that runs next. Everything that can hold one back is decided here, so the
 * queue itself only runs what it is given.
 */
export const nextItem = (
  items: readonly SavedQueueItem[],
  isStarted: (id: number) => boolean,
): SavedQueueItem | undefined => items.find(({ id, state }) => state === 'waiting' && isStarted(id))
