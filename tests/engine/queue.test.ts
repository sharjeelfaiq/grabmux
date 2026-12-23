import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import type { Programs } from '../../src/main/engines/store'
import { QueueStore } from '../../src/main/queue/queue-store'
import errors from '../samples/errors.json' with { type: 'json' }
import { fakeEngine, sampleText } from '../window/fake-engine'
import { testOptions } from './backend-options'

// The real backend and files. Only yt-dlp is replaced, so YouTube is never contacted.
const best = { kind: 'best' } as const
const isPrivate = errors.find(({ kind }) => kind === 'private')!.output
let root: string
let programs: Programs
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-queue-'))
  const engine = fakeEngine(join(root, 'engine'), {
    refused_001: { download: { error: isPrivate } },
    hidden_0001: { readError: isPrivate },
    blocked_001: { readError: sampleText('bot-check.txt') },
    hangs_00001: { download: 'hang' },
    slow_000001: { readDelayMs: 20_000 },
  })
  programs = JSON.parse(engine) as Programs
})
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

function createBackend(name: string, database: Database = openDatabase(':memory:')) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder, { recursive: true })
  const updates = { lookForFix: () => Promise.resolve('none' as const) }
  const backend = new Backend({
    ...testOptions,
    updates: updates as unknown as (typeof testOptions)['updates'],
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    logFolder: join(saveFolder, 'logs'),
    send: () => undefined,
  })
  const read = (id: string) => backend['video:details']({ text: `https://youtu.be/${id}` })
  const add = async (id: string) => {
    expect(await read(id)).toMatchObject({ status: 'ok' })
    expect(await backend['queue:add']({ videoId: id, quality: best })).toMatchObject({ ok: true })
  }
  const states = async () => (await backend['queue:get']()).items.map(({ state }) => state)
  const ended = () =>
    expect
      .poll(async () => (await backend['queue:get']()).isRunning, { timeout: 40_000 })
      .toBe(false)
  const videos = () => readdirSync(saveFolder).filter((file) => file.endsWith('.mkv'))
  return { backend, database, saveFolder, read, add, states, ended, videos }
}

it('saves every video that it can, after one that YouTube refuses', async () => {
  const { backend, add, states, ended, videos } = createBackend('goes on')
  expect(await backend['queue:add']({ videoId: 'unread_0001', quality: best })).toMatchObject({
    ok: false,
  })
  for (const id of ['works_00001', 'refused_001', 'works_00002']) await add(id)
  expect(await backend['queue:start']()).toMatchObject({ isRunning: true })
  expect(backend.isDownloading).toBe(true)
  await ended()
  expect(await states()).toEqual(['done', 'failed', 'done'])
  expect(videos()).toHaveLength(2)
  const [first] = (await backend['queue:get']()).items
  expect(await backend['download:open']({ jobId: first!.jobId!, action: 'open' })).toBeNull()
})

it('reads the videos again after a restart, and stops at the bot check', async () => {
  const database = openDatabase(':memory:')
  const store = new QueueStore(database)
  // Left over from an earlier start, so nothing is known about them.
  for (const id of ['hidden_0001', 'works_00001', 'blocked_001', 'works_00002']) {
    store.add({ id, title: id }, best)
  }
  const { backend, states, ended, videos, saveFolder } = createBackend('restart', database)
  expect(await states()).toEqual(['waiting', 'waiting', 'waiting', 'waiting'])
  await backend['queue:start']()
  await ended()
  expect(await states()).toEqual(['failed', 'done', 'waiting', 'waiting'])
  expect(videos()).toHaveLength(1)
  const { items, stop } = await backend['queue:get']()
  expect(items[0]!.failure).toBe('private')
  expect(stop).toMatchObject({ failure: { kind: 'bot-check', signIn: 'none' } })
  const log = readFileSync(join(saveFolder, 'logs', stop!.failure.log!), 'utf8')
  expect(log).toContain('not a bot')
})

it('waits for a download that was started without the queue, and can be cancelled', async () => {
  const { backend, read, add, states, ended, videos } = createBackend('one at a time')
  await add('works_00001')
  await read('hangs_00001')
  const direct = await backend['download:start']({ videoId: 'hangs_00001', quality: best })
  await backend['queue:start']()
  await new Promise((done) => setTimeout(done, 500))
  expect(videos()).toEqual([])
  expect((await backend['queue:get']()).items[0]).toMatchObject({ state: 'running', jobId: null })
  if (!direct.ok) throw new Error(direct.message)
  await backend['download:cancel']({ jobId: direct.jobId, keepPartialFiles: false })
  await ended()
  expect(await states()).toEqual(['done'])
  expect(videos()).toHaveLength(1)
})

it('stops when the save folder is gone, and keeps the video in the queue', async () => {
  const { backend, add, states, ended, saveFolder } = createBackend('folder gone')
  await add('works_00001')
  rmSync(saveFolder, { recursive: true, maxRetries: 5, retryDelay: 100 })
  await backend['queue:start']()
  await ended()
  expect(await states()).toEqual(['waiting'])
  expect((await backend['queue:get']()).stop).toMatchObject({ failure: { kind: 'folder' } })
})

it('keeps an interrupted video for the next start when Grabmux closes', async () => {
  const { backend, database, add } = createBackend('closes')
  await add('hangs_00001')
  await backend['queue:start']()
  await expect.poll(async () => (await backend['queue:get']()).items[0]!.jobId).not.toBeNull()
  await backend.stopEverything()
  const next = createBackend('closes', database)
  expect(await next.states()).toEqual(['waiting'])
  expect(next.backend.isDownloading).toBe(false)
})

it('cancels the current download at any moment, and goes on with the next one', async () => {
  const { backend, read, add, states, ended, videos, saveFolder } = createBackend('cancels')
  for (const id of ['hangs_00001', 'works_00001', 'works_00002']) await add(id)
  await read('hangs_00001')
  const direct = await backend['download:start']({ videoId: 'hangs_00001', quality: best })
  if (!direct.ok) throw new Error(direct.message)
  const [first, second] = (await backend['queue:get']()).items
  await backend['queue:move']({ id: second!.id, to: 'up' })
  await backend['queue:start']()

  // It is waiting for the other download, so it has no job yet.
  await backend['queue:cancel']({ id: second!.id, keepPartialFiles: false })
  await expect.poll(states).toEqual(['running', 'waiting'])
  await backend['download:cancel']({ jobId: direct.jobId, keepPartialFiles: false })

  const jobId = async () => (await backend['queue:get']()).items[0]!.jobId
  await expect.poll(jobId).not.toBeNull()
  // Not the current one, so nothing happens.
  await backend['queue:cancel']({ id: 999, keepPartialFiles: false })
  expect(await states()).toEqual(['running', 'waiting'])
  await backend['queue:cancel']({ id: first!.id, keepPartialFiles: false })
  await ended()
  expect(await states()).toEqual(['done'])
  expect(videos()).toHaveLength(1)
  expect(readdirSync(saveFolder).filter((name) => name.startsWith('.grabmux-'))).toEqual([])
})

it('cancels while the details are being read', async () => {
  const database = openDatabase(':memory:')
  const store = new QueueStore(database)
  for (const id of ['slow_000001', 'works_00001']) store.add({ id, title: id }, best)
  const { backend, states, ended } = createBackend('reading', database)
  await backend['queue:start']()
  await new Promise((done) => setTimeout(done, 300))
  const [first] = (await backend['queue:get']()).items
  await backend['queue:cancel']({ id: first!.id, keepPartialFiles: false })
  await ended()
  expect(await states()).toEqual(['done'])
})

it('still knows an earlier video after others were read', async () => {
  const { backend, read, states } = createBackend('several')
  await read('works_00001')
  await read('works_00002')
  await backend['queue:add']({ videoId: 'works_00001', quality: best })
  expect(await states()).toEqual(['waiting'])
})
