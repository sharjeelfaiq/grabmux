import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Backend, type BackendOptions } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { HistoryStore } from '@shared/backend/database/history'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { linkTo } from '@shared/facts/sites/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { fakeEngine, type Behaviour } from '../window/fake-engine'
import { testOptions } from './backend-options'

// The real backend and files. Only yt-dlp is replaced, and nothing tells the backend that it ends.
const best = { kind: 'best' } as const
let root: string
let database: Database
let folder: string
const all: Backend[] = []

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-cut-off-'))
  folder = join(root, 'videos')
  mkdirSync(folder)
  database = openDatabase(':memory:')
})
afterEach(async () => {
  await Promise.all(all.splice(0).map((one) => one.stopEverything()))
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** Opens Grabmux with what is in the database, whatever ran before. */
function open(videos: Record<string, Behaviour>, more: Partial<BackendOptions> = {}): Backend {
  const programs = JSON.parse(fakeEngine(join(root, 'engine'), videos)) as Programs
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, folder),
    queue: new QueueStore(database),
    history: new HistoryStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    queuePauseMs: 0,
    send: () => undefined,
    ...more,
  })
  all.push(backend)
  return backend
}
const stuck: Record<string, Behaviour> = {
  works_00001: { title: 'First', download: 'hang' },
  works_00002: { title: 'Second', download: 'hang' },
}
const healthy = { works_00001: { title: 'First' }, works_00002: { title: 'Second' } }
/** A busy computer needs more than the usual second to start the program. */
const isRunning = (backend: Backend) =>
  expect
    .poll(() => readdirSync(folder).length > 0 && backend.isDownloading, { timeout: 20_000 })
    .toBe(true)
/** The file is there before Grabmux has tidied up behind it, and that takes a busy computer more than a second. */
const isFinished = (backend: Backend) =>
  expect.poll(() => backend.isDownloading, { timeout: 20_000 }).toBe(false)
const videos = () => readdirSync(folder).filter((name) => /\.(mkv|mp4)$/.test(name))

/** What it was working on ends with it, but it writes nothing any more, like one that was killed. */
async function kill(backend: Backend) {
  const { settings } = { settings: new SettingsStore(database, folder) }
  const { work } = settings
  await backend.stopEverything()
  settings.work = work
}

it('goes on with everything after one press, and with nothing before it', async () => {
  const first = open(stuck)
  await first['queue:add-links']({ links: ['works_00001', 'works_00002'].map(linkTo) })
  await first['queue:start']()
  await isRunning(first)
  await kill(first)

  const second = open(healthy)
  const { cutOff, isRunning: isActive, items } = await second['queue:get']()
  expect(cutOff).toEqual({ at: expect.closeTo(Date.now(), -5), by: 'unknown' })
  expect([isActive, items.map(({ state }) => state)]).toEqual([false, ['waiting', 'waiting']])
  await second['queue:cut-off']({ goesOn: true })
  await expect.poll(() => videos().length, { timeout: 90_000 }).toBe(2)
  await isFinished(second)
  expect((await second['queue:get']()).cutOff).toBeUndefined()
  // Only what the user started. A third start has nothing to say.
  expect((await open(healthy)['queue:get']()).cutOff).toBeUndefined()
})

it('goes on with a download that was started without the queue', async () => {
  const first = open(stuck)
  await first['video:details']({ text: linkTo('works_00001') })
  expect(await first['download:start']({ videoId: 'works_00001', quality: best })).toMatchObject({
    ok: true,
  })
  await isRunning(first)
  await kill(first)

  const second = open(healthy)
  // One that waits and was never started stays as it is.
  await second['queue:add-links']({ links: [linkTo('works_00002')] })
  await second['queue:cut-off']({ goesOn: true })
  await expect.poll(videos, { timeout: 90_000 }).toEqual(['First [works_00001].mkv'])
  await isFinished(second)
  expect((await second['queue:get']()).items).toMatchObject([
    { state: 'waiting', videoId: 'works_00002' },
    { state: 'done' },
  ])
})

it('says nothing after Grabmux was closed in the usual way, or when the user does not want it', async () => {
  const first = open(stuck)
  await first['queue:add-links']({ links: [linkTo('works_00001')] })
  await first['queue:start']()
  await isRunning(first)
  await first.stopEverything()
  const second = open(stuck)
  expect((await second['queue:get']()).cutOff).toBeUndefined()

  await second['queue:start']()
  await isRunning(second)
  await kill(second)
  const third = open(healthy)
  await third['queue:cut-off']({ goesOn: false })
  expect((await third['queue:get']()).cutOff).toBeUndefined()
  expect(third.isDownloading).toBe(false)
  expect((await open(healthy)['queue:get']()).cutOff).toBeUndefined()
})

it('tells who stopped it, if the system knows', async () => {
  const work = { items: [1], single: null, by: 'unknown' as const }
  const settings = new SettingsStore(database, folder)
  new QueueStore(database).add({ id: 'works_00001', title: 'First' }, best)
  const at = Date.now() - 60 * 60_000
  settings.work = { ...work, at }
  const told = open(healthy, { howEnded: () => Promise.resolve({ at: at + 30_000, by: 'system' }) })
  await expect
    .poll(async () => (await told['queue:get']()).cutOff)
    .toEqual({ at: at + 30_000, by: 'system' })
  // Android also remembers the end before that.
  settings.work = { ...work, at }
  const old = open(healthy, { howEnded: () => Promise.resolve({ at: at - 90_000, by: 'crash' }) })
  await Promise.resolve()
  expect((await old['queue:get']()).cutOff).toEqual({ at, by: 'unknown' })
})

it('lists a finished file that Grabmux could not list any more, and saves it only once', async () => {
  const queue = new QueueStore(database)
  const id = queue.add({ id: 'works_00001', title: 'First' }, best)
  const settings = new SettingsStore(database, folder)
  const file = join(folder, 'First [works_00001].mkv')
  const video = { id: 'works_00001', title: 'First', durationSeconds: 3 }
  settings.placed = { file, folder: join(folder, '.grabmux-x'), video, quality: best }
  settings.work = { at: Date.now(), by: 'unknown', items: [id], single: null }
  queue.setState(id, 'running')
  const backend = open(healthy)
  expect(await backend['history:get']()).toMatchObject([{ title: 'First', videoId: 'works_00001' }])
  const { items, cutOff } = await backend['queue:get']()
  expect(items.filter(({ state }) => state === 'waiting')).toEqual([])
  expect(cutOff).toBeUndefined()
  expect(settings.placed).toBeNull()
})
