import type { QueueState, RequestInput } from '@shared/api'
import { useQueueStore } from './queue-store'
import { rowsIn, type GroupRow, type VideoRow } from './queue-view'

export type Row = VideoRow | GroupRow
type Move = RequestInput<'queue:move'>

export const keyOf = (row: Row): string =>
  'group' in row ? `list ${row.group.id}` : `video ${row.item.id}`
const whatOf = (row: Row): Move['what'] =>
  'group' in row ? { groupId: row.group.id } : { id: row.item.id }
const statesOf = (row: Row) =>
  'group' in row ? row.videos.map(({ item }) => item.state) : [row.item.state]
/** What is being saved, what is done and what failed stays where it is. */
export const canMove = (row: Row): boolean => statesOf(row).includes('waiting')

/** The entries of the menu that do the same as dragging. */
export const MOVES = [
  { to: 'up', name: 'Move up' },
  { to: 'down', name: 'Move down' },
  { to: 'top', name: 'To the top' },
  { to: 'end', name: 'To the end' },
] as const
export const isThere = ({ isFirst, isLast }: Row, to: (typeof MOVES)[number]['to']): boolean =>
  to === 'up' || to === 'top' ? isFirst : isLast

/** Where it stands among those that wait beside it, like "3 of 12". */
function placeIn(queue: QueueState, what: Move['what']): string {
  const rows = rowsIn(queue)
  const isIt = (row: Row) => JSON.stringify(whatOf(row)) === JSON.stringify(what)
  const lists: Row[][] = [rows, ...rows.flatMap((row) => ('group' in row ? [row.videos] : []))]
  const beside = lists.find((list) => list.some(isIt))?.filter(canMove) ?? []
  const place = beside.findIndex(isIt)
  return place < 0 ? '' : `${place + 1} of ${beside.length}`
}

/** Puts it there, and answers with its new place in words, for a screen reader. */
export async function moveRow(row: Row, to: Move['to']): Promise<string> {
  const what = whatOf(row)
  await useQueueStore.getState().move({ what, to })
  const { queue, problem } = useQueueStore.getState()
  return queue && !problem ? placeIn(queue, what) : ''
}

/** Where a row is in its list, without what moves it for the eye. */
export interface Slot {
  key: string
  top: number
  height: number
}
export interface Room {
  /** So many others stand before the one that is held. */
  at: number
  /** How far it is from its slot. It cannot leave the list. */
  by: number
  /** How far it would be once it is let go. */
  lands: number
  /** How far each other one gives way. */
  shifts: ReadonlyMap<string, number>
}

/** Who makes room for a row that was moved so far. It passes another one when it covers half of it. */
export function roomFor(
  slots: readonly Slot[],
  rows: readonly Row[],
  key: string,
  by: number,
): Room {
  const from = slots.findIndex((slot) => slot.key === key)
  const held = slots[from]!
  // Nothing goes above the one that is being saved.
  const running = rows.findLast((row) => !('group' in row) && row.item.state === 'running')
  const first = running ? slots.findIndex((slot) => slot.key === keyOf(running)) + 1 : 0
  const last = slots.at(-1)!
  const end = (slot: Slot) => slot.top + slot.height
  const now = Math.min(
    Math.max(by, slots[Math.min(first, from)]!.top - held.top),
    end(last) - end(held),
  )
  const isBefore = (slot: Slot, place: number) => {
    const middle = slot.top + slot.height / 2
    return place < from ? place < first || held.top + now >= middle : end(held) + now > middle
  }
  const at = slots.filter((slot, place) => place !== from && isBefore(slot, place)).length
  const beside = slots[from + 1] ?? slots[from - 1]
  const gap = !beside ? 0 : beside.top > held.top ? beside.top - end(held) : held.top - end(beside)
  const far = held.height + gap
  const shifts = new Map(
    slots.flatMap(({ key }, place): [string, number][] => {
      if (place > from && place <= at) return [[key, -far]]
      return place < from && place >= at ? [[key, far]] : []
    }),
  )
  const goal = slots[at]!
  const lands = at > from ? end(goal) - end(held) : goal.top - held.top
  return { at, by: now, lands, shifts }
}

/** What the queue is told when a row is let go behind so many others. Undefined if it stays there. */
export function targetOf(rows: readonly Row[], key: string, at: number): Move['to'] | undefined {
  if (keyOf(rows[at]!) === key) return undefined
  const after = rows.filter((row) => keyOf(row) !== key).slice(at)
  // Those that are saved have no place in the queue any more.
  const next = after.find((row) =>
    statesOf(row).some((state) => state !== 'done' && state !== 'running'),
  )
  return next ? { before: whatOf(next) } : 'end'
}
