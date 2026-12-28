import { beforeEach, expect, it } from 'vitest'
import type { Database } from 'better-sqlite3'
import { HistoryStore } from '@shared/backend/database/history'
import { openDatabase } from '../../../src/main/database/open-database'

let database: Database
let history: HistoryStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
})
const add = (id: string) =>
  history.add(
    { id, title: `Title ${id}`, durationSeconds: 217 },
    { kind: 'resolution', resolution: 720 },
    `C:\\${id}`,
  )
const titles = () => history.list().map(({ title }) => title)

it('keeps the title, quality, place, length and time, newest first', () => {
  const before = Date.now()
  add('a')
  add('b')
  expect(titles()).toEqual(['Title b', 'Title a'])
  expect(history.list()[1]).toMatchObject({
    quality: { kind: 'resolution', resolution: 720 },
    file: 'C:\\a',
    durationSeconds: 217,
  })
  expect(history.list()[1]!.finishedAt).toBeGreaterThanOrEqual(before)
})

it('lists a video as often as it was saved', () => {
  add('a')
  add('a')
  expect(titles()).toHaveLength(2)
})

it('removes one entry, and then all of them', () => {
  for (const id of ['a', 'b', 'c']) add(id)
  history.remove(history.list()[1]!.id)
  expect(titles()).toEqual(['Title c', 'Title a'])
  history.remove()
  expect(titles()).toEqual([])
})

it('brings back what was removed, each one to its place', () => {
  const at = (id: string, time: string) => {
    add(id)
    database.prepare('UPDATE downloads SET finished_at = ? WHERE video_id = ?').run(time, id)
  }
  at('a', '2026-01-01T00:00:00.000Z')
  at('b', '2026-01-02T00:00:00.000Z')
  at('c', '2026-01-03T00:00:00.000Z')
  const before = history.list()
  history.restore(history.remove(before[1]!.id))
  expect(history.list()).toEqual(before)
  history.restore(history.remove())
  expect(history.list()).toEqual(before)

  // Its number belongs to a newer entry now.
  const newest = history.remove(before[0]!.id)
  add('d')
  history.restore(newest)
  expect(titles()).toEqual(['Title d', 'Title c', 'Title b', 'Title a'])
  expect(new Set(history.list().map(({ id }) => id)).size).toBe(4)
})

it('still knows the newest file of a video that is not in the list any more', () => {
  add('a')
  database.exec("UPDATE downloads SET finished_at = '2026-01-01T00:00:00.000Z'")
  history.remove()
  history.add({ id: 'a', title: 'New title', durationSeconds: 1 }, { kind: 'audio' }, 'C:\\newer')
  // The list shows it again.
  expect(history.remembered()).toEqual([])
  add('b')
  // Later than the other one, which may be from the same millisecond.
  database.exec(
    "UPDATE downloads SET finished_at = '2099-01-01T00:00:00.000Z' WHERE video_id = 'b'",
  )
  const removed = history.remove()
  expect(history.remembered()).toMatchObject([
    { videoId: 'b' },
    { videoId: 'a', file: 'C:\\newer', quality: { kind: 'audio' } },
  ])
  history.restore(removed)
  expect(history.remembered()).toEqual([])

  history.remove()
  history.forgetRemembered()
  expect(history.remembered()).toEqual([])
})

it('remembers where the user stopped listening, and forgets it', () => {
  const id = add('a')
  const place = () => history.list()[0]!.place
  expect(place()).toBeUndefined()
  history.setPlace(id, { index: 0, seconds: 407 })
  expect(place()).toEqual({ index: 0, seconds: 407 })
  history.setPlace(id, null)
  expect(place()).toBeUndefined()
  // Someone else has changed the file.
  database.prepare('UPDATE downloads SET place = ?').run('{"index"')
  expect(place()).toBeUndefined()
  expect(titles()).toEqual(['Title a'])
})
