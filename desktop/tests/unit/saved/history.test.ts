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

const best = { kind: 'best' } as const
/** An entry that came with the list of another device. */
const copied = (files?: { title: string; file: string }[], finishedAt = 1000) => {
  const entry = { videoId: 'a', title: 'A', quality: best, finishedAt, durationSeconds: 60 }
  return history.addFromCopy([{ ...entry, file: files?.[0]?.file ?? 'C:\\old', files }], [])[0]!
}

it('takes an entry as its own when a backup brought its file back, also after Undo', () => {
  const id = copied()
  expect(history.list()[0]).toMatchObject({ isCopied: true, isBackedUp: false, savedAt: 1000 })
  const before = Date.now()
  expect(history.restored(id, ['C:\\new'], true)).toBe(true)
  const [video] = history.list()
  expect(video).toMatchObject({ id, file: 'C:\\new', finishedAt: 1000 })
  expect(video).toMatchObject({ isCopied: false, isBackedUp: true })
  expect(video!.savedAt).toBeGreaterThanOrEqual(before)
  history.restore(history.remove(id))
  expect(history.list()).toEqual([video])
})

it('keeps the present rule for an entry of which only a part came back', () => {
  const files = ['1', '2'].map((title) => ({ title, file: `C:\\${title}` }))
  const id = copied(files)
  expect(history.restored(id, [undefined, 'C:\\new'], false)).toBe(true)
  expect(history.list()[0]).toMatchObject({
    ...{ isCopied: true, isBackedUp: false, savedAt: 1000, file: 'C:\\1' },
    files: [files[0], { title: '2', file: 'C:\\new' }],
  })
})

it('lets go of a place where no file of the backup was put', () => {
  const id = copied(['mp4', 'txt'].map((title) => ({ title, file: `C:\\old.${title}` })))
  expect(history.restored(id, ['C:\\new.mp4', undefined], true)).toBe(true)
  // The text there can be one of the user.
  expect(history.list()[0]!.files).toEqual([
    { title: 'mp4', file: 'C:\\new.mp4' },
    { title: 'txt', file: '' },
  ])
})

it('restores nothing into an entry that is gone or has other files', () => {
  const id = copied()
  expect(history.restored(id, ['C:\\1', 'C:\\2'], true)).toBe(false)
  expect(history.list()[0]).toMatchObject({ file: 'C:\\old', isCopied: true })
  history.remove(id)
  expect(history.restored(id, ['C:\\new'], true)).toBe(false)
})

it('knows which videos are in a backup', () => {
  const [a, b] = [add('a'), add('b')]
  history.backedUp([a, 99])
  const marked = history.list().map(({ id, isBackedUp }) => [id, isBackedUp])
  expect(Object.fromEntries(marked)).toEqual({ [a]: true, [b]: false })
  const [, first] = history.list()
  history.restore(history.remove(a))
  expect(history.list()[1]).toEqual(first)
})

it('knows the same video again that was downloaded another time, but not another recording', () => {
  const save = (durationSeconds: number | null, quality: { kind: 'best'; name?: string } = best) =>
    history.add({ id: 'a', title: 'A', durationSeconds }, quality, 'C:\\a')
  const [short, named, long, unknown] = [
    save(60),
    save(61, { ...best, name: 'B' }),
    save(90),
    save(null),
  ]
  history.add({ id: 'a', title: 'A', durationSeconds: 60 }, { kind: 'audio' }, 'C:\\a')
  add('b')
  const alike = (durationSeconds: number | null, videoId = 'a') =>
    history
      .alike([{ videoId, quality: best, durationSeconds }])[0]!
      .map(({ id }) => id)
      .sort((one, other) => one - other)
  expect(alike(59.5)).toEqual([short, named, unknown])
  expect(alike(92)).toEqual([long, unknown])
  expect(alike(null)).toEqual([short, named, long, unknown])
  expect(alike(60, 'c')).toEqual([])
  expect(history.alike([])).toEqual([])
})
