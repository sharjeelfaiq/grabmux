import { expect, it } from 'vitest'
import type { QueueState } from '@shared/api'
import type { FailureKind } from '@shared/facts/problems/failures'
import { DownloadQueue } from '@shared/backend/queue/download-queue'
import { QueueGroups } from '@shared/backend/queue/queue-groups'
import type { QueueOutcome } from '@shared/backend/queue/queue-parts'
import { QueueStore, type SavedQueueItem } from '@shared/backend/queue/queue-store'
import { openDatabase } from '../../../src/main/database/open-database'

const best = { kind: 'best' } as const
const small = { kind: 'resolution', resolution: 480 } as const

/** A queue in which each video runs until the test ends it. */
function setUp(database = openDatabase(':memory:')) {
  const store = new QueueStore(database)
  const started: string[] = []
  let end: (outcome: QueueOutcome) => void = () => undefined
  const queue = new DownloadQueue(store, {
    run: (item: SavedQueueItem) => {
      started.push(item.videoId)
      return new Promise((done) => (end = done))
    },
    onChange: () => undefined,
  })
  const groups = new QueueGroups(store, queue, async (_id, andRemove) =>
    end(andRemove ? { result: 'cancelled', keptFiles: true } : { result: 'held' }),
  )
  const settle = () => new Promise((done) => setTimeout(done, 5))
  const addGroup = (name: string, ...ids: string[]) => {
    const group = store.groups.add(name, 0)
    const videos = ids.map((id, index) => ({ id, title: id, place: index + 1 }))
    queue.addAll(videos, small, group)
    return group
  }
  return {
    queue,
    store,
    database,
    started,
    addGroup,
    settle,
    add: (id: string) => queue.add({ id, title: id }, best),
    change: async (groupId: number, action: Parameters<QueueGroups['change']>[0]['action']) => {
      await groups.change({ groupId, action })
      await settle()
    },
    finish: async (outcome: QueueOutcome = { result: 'saved' }) => {
      end(outcome)
      await settle()
    },
    order: () => queue.state().items.map(({ videoId }) => videoId),
    states: () => queue.state().items.map(({ videoId, state }) => `${videoId} ${state}`),
  }
}
const failed = (kind: FailureKind): QueueOutcome => ({
  result: 'failed',
  failure: { kind, log: null },
})
const savedIn = ({ groups }: QueueState, name: string) =>
  groups.find((group) => group.name === name)?.saved

it('saves only the list that was started, with its one quality', async () => {
  const { queue, add, addGroup, change, finish, started } = setUp()
  add('single')
  const kites = addGroup('Kites', 'k1', 'k2')
  await change(kites, 'start')
  await finish()
  await finish()
  expect(started).toEqual(['k1', 'k2'])
  const { items, isRunning } = queue.state()
  expect(isRunning).toBe(false)
  expect(items.filter(({ groupId }) => groupId === kites).map(({ quality }) => quality)).toEqual([
    small,
    small,
  ])
  expect(items[0]).toMatchObject({ videoId: 'single', state: 'waiting', groupId: null })
})

it('goes on after a video that failed, and tries all that failed once more', async () => {
  const { addGroup, change, finish, states, started } = setUp()
  const kites = addGroup('Kites', 'a', 'b', 'c', 'd')
  await change(kites, 'start')
  await finish(failed('check'))
  await finish(failed('private'))
  await finish()
  await finish()
  expect(states()).toEqual(['a failed', 'b failed', 'c done', 'd done'])
  await change(kites, 'retry')
  // A private video stays private.
  expect(states()).toEqual(['a running', 'b failed', 'c done', 'd done'])
  expect(started).toEqual(['a', 'b', 'c', 'd', 'a'])
})

it('pauses a list at once while the others go on', async () => {
  const { addGroup, change, finish, states, started, queue } = setUp()
  const kites = addGroup('Kites', 'k1', 'k2')
  addGroup('Boats', 'b1', 'b2')
  queue.start()
  await change(kites, 'pause')
  expect(states()).toEqual(['k1 waiting', 'k2 waiting', 'b1 running', 'b2 waiting'])
  expect(queue.state().items.map(({ isStarted }) => isStarted)).toEqual([false, false, false, true])
  await finish()
  await finish()
  expect(queue.state().isRunning).toBe(false)
  await change(kites, 'start')
  expect(started).toEqual(['k1', 'b1', 'b2', 'k1'])
})

it('moves a list as one, and its videos inside it', () => {
  const { queue, add, addGroup, order } = setUp()
  add('one')
  const kites = addGroup('Kites', 'k1', 'k2', 'k3')
  const last = add('two')
  queue.move({ what: { groupId: kites }, to: 'up' })
  expect(order()).toEqual(['k1', 'k2', 'k3', 'one', 'two'])
  queue.move({ what: { groupId: kites }, to: 'up' })
  queue.move({ what: { id: last }, to: 'up' })
  queue.move({ what: { id: last }, to: 'up' })
  expect(order()).toEqual(['two', 'k1', 'k2', 'k3', 'one'])
  const k3 = queue.state().items.find(({ videoId }) => videoId === 'k3')!.id
  queue.move({ what: { id: k3 }, to: 'down' })
  queue.move({ what: { id: k3 }, to: 'up' })
  expect(order()).toEqual(['two', 'k1', 'k3', 'k2', 'one'])
  queue.move({ what: { groupId: kites }, to: 'down' })
  expect(order()).toEqual(['two', 'one', 'k1', 'k3', 'k2'])
})

it('puts a video or a list to an end, or before another one, also after a restart', async () => {
  const { queue, add, addGroup, finish, order, database } = setUp()
  const [one, two] = [add('one'), add('two')]
  const kites = addGroup('Kites', 'k1', 'k2')
  const three = add('three')
  const inKites = (name: string) => queue.state().items.find(({ videoId }) => videoId === name)!.id
  queue.move({ what: { id: three }, to: 'top' })
  expect(order()).toEqual(['three', 'one', 'two', 'k1', 'k2'])
  queue.move({ what: { groupId: kites }, to: { before: { id: one } } })
  expect(order()).toEqual(['three', 'k1', 'k2', 'one', 'two'])
  queue.move({ what: { id: two }, to: { before: { groupId: kites } } })
  queue.move({ what: { id: three }, to: 'end' })
  expect(order()).toEqual(['two', 'k1', 'k2', 'one', 'three'])
  queue.move({ what: { id: inKites('k2') }, to: 'top' })
  expect(order()).toEqual(['two', 'k2', 'k1', 'one', 'three'])
  // A video of a list stays in it, and what is not there is no place.
  queue.move({ what: { id: inKites('k2') }, to: { before: { id: one } } })
  queue.move({ what: { id: one }, to: { before: { id: 999 } } })
  expect(order()).toEqual(['two', 'k2', 'k1', 'one', 'three'])
  expect(setUp(database).order()).toEqual(['two', 'k2', 'k1', 'one', 'three'])

  // The one that is being saved keeps its place, and nothing is put before it.
  queue.start()
  await finish({ result: 'saved' })
  queue.move({ what: { id: three }, to: 'top' })
  queue.move({ what: { groupId: kites }, to: 'end' })
  expect(queue.state().items.map(({ videoId }) => videoId)).toEqual([
    'two',
    'k2',
    'three',
    'one',
    'k1',
  ])
})

it('takes a list out, also while one of its videos is saved, and brings it back', async () => {
  const { queue, add, addGroup, change, finish, states, settle, started } = setUp()
  const kites = addGroup('Kites', 'k1', 'k2', 'k3')
  add('other')
  queue.start()
  await finish()
  expect(states()).toEqual(['k1 done', 'k2 running', 'k3 waiting', 'other waiting'])
  await change(kites, 'remove')
  expect(states()).toEqual(['k1 done', 'other running'])
  queue.restore()
  expect(states()).toEqual(['k1 done', 'k2 waiting', 'k3 waiting', 'other running'])
  await finish()
  await finish()
  await finish()
  await settle()
  expect(started).toEqual(['k1', 'k2', 'other', 'k2', 'k3'])
  expect(savedIn(queue.state(), 'Kites')).toBe(3)
})

it('waits after a restart, still knows how many were saved, and forgets lists that are over', async () => {
  const first = setUp()
  const kites = first.addGroup('Kites', 'k1', 'k2', 'k3')
  const boats = first.addGroup('Boats', 'b1')
  await first.change(boats, 'start')
  await first.finish()
  await first.change(kites, 'start')
  await first.finish()
  expect(first.states()).toEqual(['k1 done', 'k2 running', 'k3 waiting', 'b1 done'])

  const next = setUp(first.database)
  expect(next.states()).toEqual(['k2 waiting', 'k3 waiting'])
  expect(next.queue.state()).toMatchObject({
    isRunning: false,
    groups: [{ id: kites, name: 'Kites', saved: 1 }],
  })
  await next.change(kites, 'start')
  expect(next.states()).toEqual(['k2 running', 'k3 waiting'])
})

it('stops a list at the bot check, and goes on when the user starts it again', async () => {
  const { queue, addGroup, change, finish, states } = setUp()
  const kites = addGroup('Kites', 'a', 'b')
  await change(kites, 'start')
  await finish(failed('bot-check'))
  expect(states()).toEqual(['a waiting', 'b waiting'])
  expect(queue.state()).toMatchObject({
    isRunning: false,
    stop: { failure: { kind: 'bot-check' } },
  })
  await change(kites, 'start')
  expect(states()).toEqual(['a running', 'b waiting'])
})

it('writes the places of a long list with zeros, so that files stay in order', () => {
  const { store } = setUp()
  const group = store.groups.add('Kites', 3)
  expect(store.groups.placeOf({ groupId: group, numberInList: 7 })).toEqual({
    list: 'Kites',
    number: '007',
  })
  const album = store.groups.add('Hills', 0, { isAlbum: true })
  expect(store.groups.placeOf({ groupId: album, numberInList: 7 })).toEqual({
    ...{ list: 'Hills', number: null },
    album: { name: 'Hills', track: 7 },
  })
  const plain = store.groups.add('Boats', 0)
  expect(store.groups.placeOf({ groupId: plain, numberInList: 7 })?.number).toBeNull()
  expect(store.groups.placeOf({ groupId: null, numberInList: null })).toBeUndefined()
})
