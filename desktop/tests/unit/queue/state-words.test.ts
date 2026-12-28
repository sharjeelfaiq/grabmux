import type { QueueState } from '@shared/api'
import { beforeAll, expect, it, vi } from 'vitest'

let rowsIn: (typeof import('@shared/ui/queue/queue-view'))['rowsIn']
beforeAll(async () => {
  vi.stubGlobal('grabmux', {
    onQueueChange: () => () => undefined,
    onDownloadEvent: () => () => undefined,
  })
  ;({ rowsIn } = await import('@shared/ui/queue/queue-view'))
})

type Item = QueueState['items'][number]
const item = (id: number, change: Partial<Item> = {}) =>
  ({
    ...{ id, state: 'waiting', isStarted: true, groupId: null },
    ...{ notes: [], missingSubtitles: [], isHeldBack: false },
    ...change,
  }) as unknown as Item
const queue = (items: Item[], change: Partial<QueueState> = {}): QueueState => ({
  ...{ items, groups: [], isRunning: true, hold: null, blocked: [], stop: null },
  ...change,
})
const words = (state: QueueState) => rowsIn(state).map(({ word }) => word)
const hold = { message: 'This Wi-Fi costs data.', id: 1, bytes: null, canAllow: true }

it('says of each video whether it waits, and for what', () => {
  const items = [item(1), item(2), item(3, { isStarted: false }), item(4, { state: 'failed' })]
  expect(words(queue(items))).toEqual(['Next', 'Waiting', 'Paused', 'Failed'])
  expect(words(queue([item(1, { state: 'done', isHeldBack: true })]))).toEqual(['Saved'])
})

it('says that all wait for a connection that costs no data, or for any', () => {
  const items = [item(1), item(2)]
  expect(words(queue(items, { hold }))).toEqual(['Waits for Wi-Fi', 'Waits for Wi-Fi'])
  expect(words(queue(items, { hold: { ...hold, canAllow: false } }))).toEqual([
    'Waits for a connection',
    'Waits for a connection',
  ])
})

it('tells a queue that nobody has started from one with a time', () => {
  const items = [item(1, { isStarted: false })]
  expect(words(queue(items, { isRunning: false }))).toEqual(['Paused'])
  const schedule = { startAt: 1, pauseAt: null, staysAwake: false, phase: 'waiting' as const }
  expect(words(queue(items, { isRunning: false, schedule }))).toEqual(['Planned'])
})

it('says of a list what those that wait have in common', () => {
  const groups = [{ id: 1, name: 'Space', saved: 0 }]
  const own = { groupId: 1 }
  const failed = item(1, { ...own, state: 'failed' })
  const paused = item(2, { ...own, isStarted: false })
  expect(words(queue([failed, paused], { groups }))).toEqual(['Paused'])
  expect(words(queue([failed], { groups }))).toEqual([null])
})
