import { beforeEach, expect, it } from 'vitest'
import type { Database } from 'better-sqlite3'
import { HistoryStore } from '@shared/backend/database/history'
import { openDatabase } from '../../src/main/database/open-database'

let database: Database
let history: HistoryStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
})
const add = (id: string) =>
  history.add({ id, title: `Title ${id}` }, { kind: 'resolution', resolution: 720 }, `C:\\${id}`)
const titles = () => history.list().map(({ title }) => title)

it('keeps the title, quality, place and time, newest first', () => {
  const before = Date.now()
  add('a')
  add('b')
  expect(titles()).toEqual(['Title b', 'Title a'])
  expect(history.list()[1]).toMatchObject({
    quality: { kind: 'resolution', resolution: 720 },
    file: 'C:\\a',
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
