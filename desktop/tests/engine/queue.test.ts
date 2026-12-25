import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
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
    broken_0001: { download: { error: 'ERROR: something new', keepsStreams: true } },
    hangs_00001: { download: 'hang' },
    slow_000001: { readDelayMs: 20_000 },
    quick_00001: { readDelayMs: 2000 },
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
  const videos = () => readdirSync(saveFolder).filter((file) => /\.(mkv|mp4)$/.test(file))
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

it('adds links without reading them, and reads each one when its turn comes', async () => {
  const { backend, database, read, states, ended, videos } = createBackend('links')
  const link = (id: string) => `https://www.youtube.com/watch?v=${id}`
  await read('works_00001')
  await backend['queue:add']({ videoId: 'works_00001', quality: best })
  const changes = {
    defaultQuality: { kind: 'resolution', resolution: 1000 },
    defaultContainer: 'mkv',
  }
  new SettingsStore(database, '').set(changes as never)

  const links = [
    'works_00001',
    'works_00002',
    'hidden_0001',
    'works_00002',
    'blocked_001',
    'works_00003',
  ]
  const reply = await backend['queue:add-links']({ links: links.map(link) })
  expect(reply).toMatchObject({ added: 4, repeated: 1 })
  // Nothing was asked from YouTube yet, so only the links are known.
  expect(reply.queue.items.slice(1).map(({ title }) => title)).toEqual([
    'https://www.youtube.com/watch?v=works_00002',
    'https://www.youtube.com/watch?v=hidden_0001',
    'https://www.youtube.com/watch?v=blocked_001',
    'https://www.youtube.com/watch?v=works_00003',
  ])

  await backend['queue:start']()
  await ended()
  // One at a time, on after a private video, and no further than the bot check.
  expect(await states()).toEqual(['done', 'done', 'failed', 'waiting', 'waiting'])
  expect(videos()).toHaveLength(2)
  const { items } = await backend['queue:get']()
  const details = JSON.parse(sampleText('4k.json')) as { title: string }
  expect(items[1]).toMatchObject({ title: details.title })
  // The video has no such resolution, so the row names the one that is saved.
  const { quality } = items[1]!
  expect(quality).toMatchObject({ kind: 'resolution', container: 'mkv' })
  expect(quality.kind === 'resolution' && quality.resolution).toBeLessThan(1000)
  expect(items[4]).toMatchObject({ title: 'https://www.youtube.com/watch?v=works_00003' })
})

it('refuses everything that is not the link of one video', async () => {
  const { backend, states } = createBackend('wrong links')
  const links = [
    'https://www.youtube.com/playlist?list=PL1',
    'https://example.org/1',
    '--exec=calc',
  ]
  expect(await backend['queue:add-links']({ links })).toMatchObject({ added: 0, repeated: 0 })
  expect(await states()).toEqual([])
})

it('tries a failed video again in the same work folder, and shows the log of each attempt', async () => {
  const { backend, add, states, ended, saveFolder } = createBackend('again')
  const workFolders = () => readdirSync(saveFolder).filter((name) => name.startsWith('.grabmux-'))
  const first = async () => (await backend['queue:get']()).items[0]!
  await add('broken_0001')
  await backend['queue:start']()
  await ended()
  expect(await first()).toMatchObject({ state: 'failed', failure: 'unknown' })
  const { id, log } = await first()
  expect(await backend['log:show']({ log: log!, action: 'copy' })).toBeNull()
  const kept = workFolders()
  expect(kept).toHaveLength(1)

  expect(await backend['queue:retry']({ id })).toMatchObject({ isRunning: true })
  await ended()
  expect(await states()).toEqual(['failed'])
  expect(workFolders()).toEqual(kept)
  expect((await first()).log).not.toBe(log)
})

const save = (backend: Backend, id: string) =>
  backend['queue:save-link']({ link: `https://youtu.be/${id}` })

it('saves a video while its details are still being read, and reads them only once', async () => {
  const { backend, add, read, states, ended, videos } = createBackend('save now')
  await add('works_00001')
  const reading = read('quick_00001')
  await new Promise((done) => setTimeout(done, 200))
  const reply = await save(backend, 'quick_00001')
  expect(reply.outcome).toBe('started')
  expect(reply.queue.items[1]).toMatchObject({ videoId: 'quick_00001', state: 'running' })
  // The page forgets the link, which must not end the reading.
  expect(await backend['video:details']({ text: '' })).toMatchObject({ status: 'rejected' })
  expect(await reading).toEqual({ status: 'replaced' })
  await ended()
  // The first one was never started by the user.
  expect(await states()).toEqual(['waiting', 'done'])
  expect((await backend['queue:get']()).items[1]!.title).not.toContain('youtube.com')
  expect(videos()).toHaveLength(1)
  const starts = readFileSync(join(root, 'engine', 'calls.txt'), 'utf8')
  expect(starts.split('\n').filter((line) => line === 'read quick_00001')).toHaveLength(1)
}, 40_000)

it('takes its turn behind a running download, and is not added twice', async () => {
  const { backend, read, ended, videos } = createBackend('save later')
  await read('hangs_00001')
  const direct = await backend['download:start']({ videoId: 'hangs_00001', quality: best })
  if (!direct.ok) throw new Error(direct.message)
  expect((await save(backend, 'works_00001')).outcome).toBe('waiting')
  const again = await save(backend, 'works_00001')
  expect(again.outcome).toBe('present')
  expect(again.queue.items).toHaveLength(1)
  await backend['download:cancel']({ jobId: direct.jobId, keepPartialFiles: false })
  await ended()
  expect(videos()).toHaveLength(1)
}, 40_000)

it('starts a video that waits in the queue already, and explains one that cannot be read', async () => {
  const { backend, add, states, ended } = createBackend('save present')
  await add('works_00001')
  await add('works_00002')
  expect((await save(backend, 'works_00002')).outcome).toBe('started')
  await ended()
  expect(await states()).toEqual(['waiting', 'done'])
  await save(backend, 'hidden_0001')
  await ended()
  expect(await states()).toEqual(['waiting', 'done', 'failed'])
}, 40_000)

it('stops reading when the video is cancelled or Grabmux closes', async () => {
  const { backend, read, ended } = createBackend('save cancelled')
  void read('slow_000001')
  await new Promise((done) => setTimeout(done, 200))
  const { queue } = await save(backend, 'slow_000001')
  const { id } = queue.items[0]!
  expect(await backend['queue:cancel']({ id, keepPartialFiles: false })).toBeDefined()
  await ended()
  expect((await backend['queue:get']()).items).toEqual([])
  void read('slow_000001')
  await new Promise((done) => setTimeout(done, 200))
  await save(backend, 'slow_000001')
  await backend.stopEverything()
}, 15_000)

it('saves a list into a folder of its own, with numbers', async () => {
  const { backend, ended, saveFolder } = createBackend('a list')
  const videos = ['works_00001', 'refused_001', 'works_00002'].map((id, index) => ({
    id,
    title: id,
    place: index + 9,
  }))
  const list = { name: 'Kites: 1/2', quality: best, isNumbered: true, videos }
  const reply = await backend['queue:add-list']({ ...list, start: true })
  expect(reply).toMatchObject({ added: 3, repeated: 0, queue: { isRunning: true } })
  // Those that wait are not added twice.
  expect(await backend['queue:add-list']({ ...list, start: false })).toMatchObject({
    added: 0,
    repeated: 3,
  })
  await ended()
  const { items, groups } = await backend['queue:get']()
  expect(items.map(({ state }) => state)).toEqual(['done', 'failed', 'done'])
  expect(groups).toEqual([{ id: items[0]!.groupId, name: 'Kites: 1/2', saved: 2 }])
  const files = readdirSync(join(saveFolder, 'Kites 1 2'))
  expect(files).toEqual([
    expect.stringMatching(/^09 - .+ \[works_00001\]\.mkv$/),
    expect.stringMatching(/^11 - .+ \[works_00002\]\.mkv$/),
  ])
  expect(readdirSync(saveFolder).filter((name) => name !== 'logs')).toEqual(['Kites 1 2'])
})

it('says before the start that a list does not fit', async () => {
  const { backend, saveFolder } = createBackend('too large')
  expect(await backend['list:space']({ bytes: 1000 })).toBeNull()
  expect(await backend['list:space']({ bytes: 1e18 })).toContain('is free')
  rmSync(saveFolder, { recursive: true, maxRetries: 5, retryDelay: 100 })
  expect(await backend['list:space']({ bytes: 1000 })).toContain('was not found')
})
