import type { RequestInput } from '@shared/api'
import type { SavedQueueItem } from './queue-store'

export type Move = RequestInput<'queue:move'>

/**
 * The order after a waiting video or group has gone to another place. A group moves as one, and a
 * video of a group moves inside it. Undefined when there is nothing to change.
 */
export function newOrder(
  items: readonly SavedQueueItem[],
  { what, to }: Move,
): number[] | undefined {
  const open = items.filter((item) => isWaiting(item) || item.state === 'failed')
  const isMoving = isIn(what)
  const inside = 'id' in what ? open.find(isMoving)?.groupId : null
  const blocks = inside
    ? open.filter(({ groupId }) => groupId === inside).map((item) => [item])
    : blocksOf(open)

  const index = blocks.findIndex((block) => block.some(isMoving))
  const block = blocks[index]
  if (!block?.some(isWaiting)) return undefined
  const order =
    to === 'up' || to === 'down' ? swapped(blocks, index, to) : placed(blocks, block, to)
  const ids = order?.flat().map(({ id }) => id)
  const isSame = blocks.flat().every(({ id }, place) => id === ids?.[place])
  return isSame ? undefined : ids
}

type Block = SavedQueueItem[]
const isWaiting = ({ state }: SavedQueueItem) => state === 'waiting'
const isIn = (what: Move['what']) => (item: SavedQueueItem) =>
  'id' in what ? item.id === what.id : item.groupId === what.groupId

/** Changes places with the next one that waits. What failed has a place too, but no turn. */
function swapped(blocks: Block[], index: number, to: 'up' | 'down'): Block[] | undefined {
  const waits = (block: Block) => block.some(isWaiting)
  const other =
    to === 'up' ? blocks.slice(0, index).findLast(waits) : blocks.slice(index + 1).find(waits)
  const block = blocks[index]!
  return other && blocks.map((one) => (one === block ? other : one === other ? block : one))
}

function placed(
  blocks: Block[],
  block: Block,
  to: Exclude<Move['to'], 'up' | 'down'>,
): Block[] | undefined {
  const others = blocks.filter((one) => one !== block)
  if (to === 'top') return [block, ...others]
  if (to === 'end') return [...others, block]
  // It may have started or been removed while the user was dragging.
  const place = others.findIndex((one) => one.some(isIn(to.before)))
  return place < 0 ? undefined : [...others.slice(0, place), block, ...others.slice(place)]
}

/** Each group is one, and so is each video without a group. */
function blocksOf(items: readonly SavedQueueItem[]): Block[] {
  const blocks = new Map<string, Block>()
  for (const item of items) {
    const key = item.groupId === null ? `video ${item.id}` : `group ${item.groupId}`
    blocks.set(key, [...(blocks.get(key) ?? []), item])
  }
  return [...blocks.values()]
}
