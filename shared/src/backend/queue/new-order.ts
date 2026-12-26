import type { SavedQueueItem } from './queue-store'

export type Direction = 'up' | 'down'
type Moving = { id: number } | { groupId: number }

/**
 * The order after something has changed places with what waits before or after it. A group moves
 * as one, and a video of a group moves inside it. Undefined when there is nothing to change.
 */
export function newOrder(
  items: readonly SavedQueueItem[],
  moving: Moving,
  to: Direction,
): number[] | undefined {
  const open = items.filter(({ state }) => state === 'waiting' || state === 'failed')
  const isMoving = (item: SavedQueueItem) =>
    'id' in moving ? item.id === moving.id : item.groupId === moving.groupId
  const inside = 'id' in moving ? open.find(isMoving)?.groupId : null
  const blocks = inside
    ? open.filter(({ groupId }) => groupId === inside).map((item) => [item])
    : blocksOf(open)

  // What failed has a place too, but it does not wait for its turn.
  const waiting = blocks.filter((block) => block.some(({ state }) => state === 'waiting'))
  const index = waiting.findIndex((block) => block.some(isMoving))
  const other = index < 0 ? undefined : waiting[index + (to === 'up' ? -1 : 1)]
  const block = waiting[index]
  if (!block || !other) return undefined
  return blocks
    .flatMap((one) => (one === block ? other : one === other ? block : one))
    .map(({ id }) => id)
}

/** Each group is one, and so is each video without a group. */
function blocksOf(items: readonly SavedQueueItem[]): SavedQueueItem[][] {
  const blocks = new Map<string, SavedQueueItem[]>()
  for (const item of items) {
    const key = item.groupId === null ? `video ${item.id}` : `group ${item.groupId}`
    blocks.set(key, [...(blocks.get(key) ?? []), item])
  }
  return [...blocks.values()]
}
