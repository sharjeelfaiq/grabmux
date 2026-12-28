import type { QueueState } from '@shared/api'
import type { Row } from '@shared/ui/queue/order'
import { beforeAll, expect, it, vi } from 'vitest'

// Where a dragged row stands. How it looks is tried in the tests of the two apps.
type Order = typeof import('@shared/ui/queue/order')
let order: Order
beforeAll(async () => {
  vi.stubGlobal('grabmux', {
    onQueueChange: () => () => undefined,
    onDownloadEvent: () => () => undefined,
  })
  order = await import('@shared/ui/queue/order')
})

type State = QueueState['items'][number]['state']
const video = (id: number, state: State = 'waiting') =>
  ({ item: { id, state }, isFirst: false, isLast: false, isNext: false }) as Row
const list = (id: number, ...states: State[]) =>
  ({ group: { id }, videos: states.map((state, index) => video(id * 10 + index, state)) }) as Row
/** Each row is 60 high, and 10 lie between two. */
const room = (rows: Row[], key: string, by: number) =>
  order.roomFor(
    rows.map((row, index) => ({ key: order.keyOf(row), top: index * 70, height: 60 })),
    rows,
    key,
    by,
  )

it('makes room once a row covers half of another one, in both directions', () => {
  const rows = [1, 2, 3, 4].map((id) => video(id))
  expect(room(rows, 'video 1', 39)).toMatchObject({ at: 0, lands: 0, shifts: new Map() })
  expect(room(rows, 'video 1', 41)).toMatchObject({
    at: 1,
    lands: 70,
    shifts: new Map([['video 2', -70]]),
  })
  expect(room(rows, 'video 4', -100)).toMatchObject({
    ...{ at: 2, lands: -70, shifts: new Map([['video 3', 70]]) },
  })
  // It cannot leave the list.
  expect(room(rows, 'video 4', -900)).toMatchObject({ at: 0, by: -210, lands: -210 })
  expect(room(rows, 'video 1', 900)).toMatchObject({ at: 3, by: 210, lands: 210 })
  expect(room([video(1)], 'video 1', 50)).toMatchObject({ at: 0, by: 0 })
})

it('takes rows of other heights as they are', () => {
  const rows = [video(1), list(2, 'waiting', 'waiting'), video(3)]
  const slots = [
    { key: 'video 1', top: 0, height: 60 },
    { key: 'list 2', top: 70, height: 200 },
    { key: 'video 3', top: 280, height: 60 },
  ]
  const up = order.roomFor(slots, rows, 'list 2', -41)
  expect(up).toMatchObject({ at: 0, lands: -70, shifts: new Map([['video 1', 210]]) })
  const down = order.roomFor(slots, rows, 'video 1', 120)
  expect(down).toMatchObject({ at: 1, lands: 210, shifts: new Map([['list 2', -70]]) })
})

it('puts nothing above the one that is being saved', () => {
  const rows = [video(1, 'running'), video(2), video(3)]
  expect(room(rows, 'video 3', -900)).toMatchObject({ at: 1, by: -70 })
})

it('names the one before which it goes, and passes by what is over', () => {
  const rows = [
    video(1),
    video(2, 'done'),
    video(3, 'failed'),
    list(4, 'done', 'waiting'),
    video(5),
  ]
  expect(order.targetOf(rows, 'video 1', 0)).toBeUndefined()
  expect(order.targetOf(rows, 'video 5', 1)).toEqual({ before: { id: 3 } })
  expect(order.targetOf(rows, 'video 1', 2)).toEqual({ before: { groupId: 4 } })
  expect(order.targetOf(rows, 'video 1', 4)).toBe('end')
  expect(rows.map(order.canMove)).toEqual([true, false, false, true, true])
})
