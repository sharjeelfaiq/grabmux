import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it, onTestFinished } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import { migrations } from '@shared/backend/database/migrations'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { DownloadEvent } from '../../../shared/src/api'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

const best: QualityChoice = { kind: 'best' }
type Format = Record<string, unknown>
let root: string
let local: LocalVideo
let changed: LocalVideo
let withBetter: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-resume-'))
  local = await serveLocalVideo(join(root, 'server'))
  changed = await serveLocalVideo(join(root, 'changed server'), (info) => {
    for (const format of info['formats'] as Format[]) format['filesize'] = 1_000_000
  })
  withBetter = await serveLocalVideo(join(root, 'better server'), (info) => {
    const formats = info['formats'] as Format[]
    const better = formats.find((format) => format['format_id'] === '134')!
    formats.push({ ...better, format_id: '137', width: 1920, height: 1080 })
  })
})
beforeEach(() => {
  for (const video of [local, changed, withBetter]) video.requests.length = 0
})
afterAll(() => {
  for (const { server } of [local, changed, withBetter]) {
    server.close()
    server.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** One start of the app. Every start with the same name has the same database. */
async function startApp(name: string, video: LocalVideo) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder, { recursive: true })
  const database = openDatabase(join(root, `${name}.db`))
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(video.programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  const close = async () => {
    await backend.stopEverything()
    if (database.open) database.close()
  }
  onTestFinished(close)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const download = async (quality = best) => {
    const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
    if (!reply.ok) throw new Error(reply.message)
    const last = () => events.findLast((e) => e.jobId === reply.jobId && e.type !== 'progress')
    await expect.poll(last, { timeout: 90_000 }).toBeDefined()
    return last()!
  }
  const restarted = () =>
    events.flatMap((e) => (e.type === 'progress' && e.progress.restarted) || []).at(-1)
  return { backend, close, download, restarted, saveFolder }
}

/** Leaves a part of the picture behind and closes the app. Answers with that file. */
async function interrupt(name: string): Promise<string> {
  const { backend, download, close, saveFolder } = await startApp(name, local)
  Object.assign(local, { drops: Infinity, sends: 4000 })
  expect(await download()).toMatchObject({ type: 'cancelled', waits: true })
  local.drops = 0
  local.requests.length = 0
  // It would go on by itself, so the user takes it out.
  const [waiting] = (await backend['queue:get']()).items
  await backend['queue:remove']({ id: waiting!.id })
  const [item] = await backend['unfinished:get']()
  expect(item).toMatchObject({ videoId: 'localvid_01', title: 'Local: clip', quality: best })
  await close()
  const [workFolder = ''] = readdirSync(saveFolder)
  return join(saveFolder, workFolder, 'video.f243.webm.part')
}

function firstRange(video: LocalVideo) {
  const ranges: (string | undefined)[] = []
  const note = (request: { headers: { range?: string } }) => ranges.push(request.headers.range)
  video.server.on('request', note)
  onTestFinished(() => void video.server.off('request', note))
  return () => ranges[0]
}

it('goes on after a restart with the same streams, even if there is a better one', async () => {
  const part = await interrupt('restart')
  const before = readFileSync(part).length
  const range = firstRange(withBetter)
  const { backend, download, restarted, saveFolder } = await startApp('restart', withBetter)
  expect(await backend['unfinished:get']()).toHaveLength(1)
  expect(await download()).toMatchObject({ type: 'finished' })
  expect(range()).toBe(`bytes=${before - 1024}-`)
  expect(new Set(withBetter.requests)).toEqual(new Set(['vp9.webm', 'opus.webm']))
  expect(restarted()).toBeUndefined()
  expect(await backend['unfinished:get']()).toEqual([])
  expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].mkv'])
})

it('goes on after an update of Grabmux', async () => {
  const part = await interrupt('updated')
  const before = readFileSync(part).length
  // The same files, but remembered in the way of an earlier version.
  const file = join(root, 'updated.db')
  rmSync(file)
  const old = openDatabase(file, migrations.slice(0, 4))
  old
    .prepare(
      `INSERT INTO unfinished_downloads (video_id, title, quality, folder, started_at)
       VALUES ('localvid_01', 'Local: clip', '{"kind":"best"}', ?, '2026-12-22')`,
    )
    .run(dirname(part))
  old.close()
  const range = firstRange(local)
  const { download, restarted, saveFolder } = await startApp('updated', local)
  expect(await download({ kind: 'best', container: 'mkv' })).toMatchObject({ type: 'finished' })
  expect(range()).toBe(`bytes=${before - 1024}-`)
  expect(restarted()).toBeUndefined()
  expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].mkv'])
})

it('says that the streams have changed and starts again', async () => {
  await interrupt('changed')
  const range = firstRange(changed)
  const { download, restarted, saveFolder } = await startApp('changed', changed)
  expect(await download()).toMatchObject({ type: 'finished' })
  expect(restarted()).toBe('changed')
  expect(range()).toBeUndefined()
  expect(readdirSync(saveFolder)).toHaveLength(1)
})

it('finds damage inside the partial file, says so and starts again', async () => {
  const part = await interrupt('damaged')
  const content = readFileSync(part)
  expect(content.length).toBeGreaterThan(8000)
  content.fill(0, 5000, 7000)
  writeFileSync(part, content)
  const { download, restarted, saveFolder } = await startApp('damaged', local)
  expect(await download()).toMatchObject({ type: 'finished' })
  expect(restarted()).toBe('damaged')
  // The damaged one, and then all of it.
  expect(local.requests.filter((name) => name === 'vp9.webm')).toHaveLength(2)
  expect(readdirSync(saveFolder)).toHaveLength(1)
})

it('deletes the files that the user does not want', async () => {
  await interrupt('unwanted')
  const { backend, saveFolder } = await startApp('unwanted', local)
  const [item] = await backend['unfinished:get']()
  expect(await backend['unfinished:delete']({ id: item!.id })).toEqual([])
  expect(readdirSync(saveFolder)).toEqual([])
})

it('forgets files that are gone, but not those on an unplugged drive', async () => {
  await interrupt('gone')
  const saveFolder = join(root, 'gone')
  rmSync(saveFolder, { recursive: true })
  const database = openDatabase(join(root, 'gone.db'))
  onTestFinished(() => void database.close())
  const unfinished = new UnfinishedStore(database)
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(database, saveFolder),
    unfinished,
    logFolder: join(root, 'logs'),
    send: () => undefined,
  })
  expect(await backend['unfinished:get']()).toEqual([])
  expect(unfinished.list()).toHaveLength(1)
  mkdirSync(saveFolder)
  expect(await backend['unfinished:get']()).toEqual([])
  expect(unfinished.list()).toEqual([])
})

it('leaves a download to the queue while it waits there', async () => {
  await interrupt('queued')
  const { backend, saveFolder } = await startApp('queued', local)
  await backend['queue:add']({ videoId: 'localvid_01', quality: best })
  expect(await backend['unfinished:get']()).toEqual([])
  const range = firstRange(local)
  await backend['queue:start']()
  const states = async () => (await backend['queue:get']()).items.map(({ state }) => state)
  await expect.poll(states, { timeout: 90_000 }).toEqual(['done'])
  expect(range()).toMatch(/^bytes=[1-9]/)
  expect(readdirSync(saveFolder)).toHaveLength(1)
})
