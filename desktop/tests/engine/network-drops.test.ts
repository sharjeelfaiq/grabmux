import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it, onTestFinished } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import type { DownloadEvent } from '../../../shared/src/api'
import { testOptions } from './backend-options'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { serveLocalVideo, type LocalVideo } from './local-video'

const best = { videoId: 'localvid_01', quality: { kind: 'best' } } as const
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-drops-'))
  local = await serveLocalVideo(join(root, 'server'))
})
/** Whether other sites answer. */
const internet = { isThere: true }
beforeEach(() => {
  internet.isThere = true
  local.drops = 0
  local.requests.length = 0
})
afterAll(() => {
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function createBackend(name: string, retrySleep: string) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    logFolder: join(root, 'logs'),
    retrySleep,
    queue: new QueueStore(openDatabase(':memory:')),
    connection: Object.assign(Object.create(testOptions.connection), {
      isThere: () => Promise.resolve(internet.isThere),
    }) as typeof testOptions.connection,
    send: (event) => events.push(event),
  })
  onTestFinished(() => backend.stopEverything())
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const start = async () => {
    events.length = 0
    const reply = await backend['download:start'](best)
    if (!reply.ok) throw new Error(reply.message)
    return reply.jobId
  }
  const ended = () =>
    expect
      .poll(() => events.at(-1)?.type, { timeout: 30_000 })
      .toMatch(/finished|failed|cancelled/)
      .then(() => events.at(-1)!)
  const retries = () => [
    ...new Set(events.flatMap((e) => (e.type === 'progress' && e.progress.retry?.attempt) || [])),
  ]
  return { backend, saveFolder, events, start, ended, retries }
}

it('goes on by itself after short drops', async () => {
  const { start, ended, retries, saveFolder } = await createBackend('short', '0.3')
  local.drops = 2
  await start()
  expect(await ended()).toMatchObject({ type: 'finished' })
  expect(retries()).toEqual([1, 2])
  expect(local.requests.filter((name) => name === 'vp9.webm')).toHaveLength(3)
  expect(readdirSync(saveFolder)).toHaveLength(1)
})

it('waits after three retries, keeps the file and goes on by itself', async () => {
  internet.isThere = false
  const { backend, start, ended, events, retries, saveFolder } = await createBackend('long', '1.5')
  local.drops = Infinity
  await start()
  expect(await ended()).toMatchObject({ type: 'cancelled', waits: true })
  expect(retries()).toEqual([1, 2, 3])
  // The first attempt and three retries. The other stream does not get as many again.
  const count = (file: string) => local.requests.filter((name) => name === file).length
  expect(count('vp9.webm')).toBe(4)
  expect(count('opus.webm')).toBeLessThan(4)
  const [workFolder = ''] = readdirSync(saveFolder)
  expect(readdirSync(join(saveFolder, workFolder))).toContain('video.f243.webm.part')

  const queue = () => backend['queue:get']()
  await expect.poll(async () => (await queue()).hold?.message).toMatch(/connection was lost/)
  expect(await queue()).toMatchObject({ stop: null, items: [{ state: 'waiting' }] })
  // Another one that is started now waits too, and asks nobody.
  local.requests.length = 0
  await expect(start()).rejects.toThrow(/connection was lost/)
  expect(local.requests).toEqual([])

  local.drops = 0
  events.length = 0
  const ranges: (string | undefined)[] = []
  const note = (request: { headers: { range?: string } }) => ranges.push(request.headers.range)
  local.server.on('request', note)
  onTestFinished(() => void local.server.off('request', note))
  internet.isThere = true
  expect(await ended()).toMatchObject({ type: 'finished' })
  expect((await queue()).items).toMatchObject([{ state: 'done' }])
  expect(ranges[0]).toMatch(/^bytes=[1-9]\d*-/)
  expect(readdirSync(saveFolder)).toHaveLength(1)
})

it('can be cancelled while it waits', async () => {
  const { backend, start, retries, saveFolder, events } = await createBackend('waiting', '60')
  local.drops = Infinity
  const jobId = await start()
  await expect.poll(retries, { timeout: 15_000 }).toEqual([1])
  const before = Date.now()
  await backend['download:cancel']({ jobId, keepPartialFiles: false })
  expect(Date.now() - before).toBeLessThan(2000)
  expect(events.at(-1)).toMatchObject({ type: 'cancelled' })
  expect(readdirSync(saveFolder)).toEqual([])
})

it('does not wait for a site that breaks off while others answer', async () => {
  const { backend, start, saveFolder } = await createBackend('site', '0')
  local.drops = Infinity
  await start()
  const item = async () => (await backend['queue:get']()).items[0]
  // yt-dlp runs three times here, one after the other. That took 13 to 27 seconds on GitHub, and once more than 30.
  await expect.poll(item, { timeout: 75_000 }).toMatchObject({ state: 'failed', failure: 'server' })
  expect((await backend['queue:get']()).stop).toBeNull()
  // What is there stays for the next try.
  expect(readdirSync(saveFolder)).toHaveLength(1)
}, 90_000)
