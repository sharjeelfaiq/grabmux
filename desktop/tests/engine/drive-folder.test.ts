import { existsSync, mkdirSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../src/main/database/open-database'
import { copyIn } from '../../src/main/platform/copy-in'
import { driveOf } from '../../src/main/platform/drive'
import { prepareFolders } from '../../src/main/platform/program-folder'
import { driveFolder, driveLetter, newFolder } from '../unit/files/drive-stand-in'
import { testOptions } from './backend-options'
import { look, serveMinute } from './local-minute'
import { serveStreams, type LocalStreams, type Track } from './local-stream'
import { programs, serveLocalVideo, type LocalVideo } from './local-video'

// A save folder in Google Drive, with folders that stand in for it. Drive copies whatever it sees, so
// it may see nothing but the finished file.

vi.mock('../../src/main/platform/copy-in', async (load) => {
  const real = await load<typeof import('../../src/main/platform/copy-in')>()
  return { ...real, copyIn: vi.fn(real.copyIn) }
})

const MKV: QualityChoice = { kind: 'best', container: 'mkv' }
const NAME = 'Local clip [localvid_01].mkv'
const data = newFolder()
const work = join(data, 'work')
let local: LocalVideo
let minute: LocalVideo
let streams: LocalStreams

beforeAll(async () => {
  prepareFolders(data, false)
  local = await serveLocalVideo(newFolder())
  minute = await serveMinute(newFolder(), (info) => {
    info['chapters'] = [
      { title: 'One', start_time: 0, end_time: 20 },
      { title: 'Two', start_time: 20, end_time: 60 },
    ]
  })
  streams = await serveStreams(newFolder())
}, 60_000)
beforeEach(() => void (local.requests.length = 0))
afterEach(() => expect(readdirSync(work)).toEqual([]))
afterAll(() => {
  for (const { server } of [local, minute, streams]) {
    server.close()
    server.closeAllConnections()
  }
})

const sizeOf = (file: string) => statSync(file, { throwIfNoEntry: false })?.size

/** One start of Grabmux. With the same database, it is the next one. */
async function start(
  saveFolder: string,
  using: Programs,
  database = openDatabase(':memory:'),
): Promise<{
  backend: Backend
  settings: SettingsStore
  /** What was in the save folder when something was heard of the download, with its size at first. */
  seen: Map<string, number | undefined>
  /** What of it was not complete then. A report can come just after the finished file has its name. */
  half: () => string[]
  begin: (quality?: QualityChoice) => Promise<string>
  end: () => Promise<Exclude<DownloadEvent, { type: 'progress' }>>
  recorded: () => number
}> {
  const events: DownloadEvent[] = []
  const seen = new Map<string, number | undefined>()
  const settings = new SettingsStore(database, saveFolder)
  const backend = new Backend({
    ...testOptions,
    ...{ queue: new QueueStore(database), unfinished: new UnfinishedStore(database) },
    ...{ settings, history: new HistoryStore(database) },
    programs: () => Promise.resolve(using),
    logFolder: join(data, 'logs'),
    retrySleep: '0.1',
    send: (event) => {
      events.push(event)
      if (event.type !== 'progress' || !existsSync(saveFolder)) return
      // While this is there, nobody else can open it, see copy-in.test.ts.
      const others = readdirSync(saveFolder).filter((name) => !name.endsWith('.part'))
      for (const name of others) {
        if (!seen.has(name)) seen.set(name, sizeOf(join(saveFolder, name)))
      }
    },
  })
  onTestFinished(() => backend.stopEverything())
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  return {
    ...{ backend, settings, seen },
    half: () =>
      [...seen.keys()].filter((name) => {
        const size = sizeOf(join(saveFolder, name))
        return size === undefined || size !== seen.get(name)
      }),
    begin: async (quality = MKV) => {
      events.length = 0
      const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
      if (!reply.ok) throw new Error(reply.message)
      return reply.jobId
    },
    end: async () => {
      const last = () => events.find((event) => event.type !== 'progress')
      await expect.poll(last, { timeout: 90_000 }).toBeDefined()
      return last()!
    },
    recorded: () =>
      events.flatMap((one) => (one.type === 'progress' && one.progress.recorded) || []).at(-1)
        ?.seconds ?? 0,
  }
}

it.each([
  ['a folder of the PC', driveFolder],
  ['the letter of Drive', driveLetter],
])('puts only the finished file into %s', async (_, stand) => {
  const folder = stand()
  const { begin, end, half } = await start(folder, local.programs)
  await begin()
  expect(await end()).toMatchObject({ type: 'finished', file: join(folder, NAME) })
  expect(half()).toEqual([])
  expect(readdirSync(folder)).toEqual([NAME])
  expect(look(join(folder, NAME)).codecs).toEqual(['vp9', 'opus'])
})

it('goes on after a stop, a new start and a crash, with nothing half in Drive', async () => {
  const folder = driveLetter()
  const database = openDatabase(':memory:')
  onTestFinished(() => void database.close())
  const first = await start(folder, local.programs, database)
  Object.assign(local, { stalls: true, sends: 4000 })
  const jobId = await first.begin()
  await expect.poll(() => local.requests, { timeout: 60_000 }).toContain('vp9.webm')
  await expect
    .poll(() => readdirSync(join(work, readdirSync(work)[0] ?? '')).join(), { timeout: 60_000 })
    .toContain('.part')
  await first.backend['download:cancel']({ jobId, keepPartialFiles: true })
  expect(readdirSync(folder)).toEqual([])
  expect(readdirSync(work)).toHaveLength(1)
  local.stalls = false
  await first.backend.stopEverything()

  // Grabmux was ended while it copied another file into Drive.
  const part = join(folder, '.grabmux-0a1b2c3d.part')
  writeFileSync(part, 'half')
  writeFileSync(join(work, 'copy-0a1b2c3d.txt'), part)
  prepareFolders(data, false)
  await expect.poll(() => readdirSync(folder)).toEqual([])

  const next = await start(folder, local.programs, database)
  expect(await next.backend['unfinished:get']()).toHaveLength(1)
  await next.begin()
  expect(await next.end()).toMatchObject({ type: 'finished' })
  expect(next.half()).toEqual([])
  expect(readdirSync(folder)).toEqual([NAME])
})

it.each([
  ['whole', MKV, NAME],
  ['split', { ...MKV, split: {} }, 'Local clip [localvid_01]'],
] as const)('needs no new download if Drive was away at the end (%s)', async (_, quality, name) => {
  const folder = driveLetter()
  const away = `${folder}-away`
  const using = quality === MKV ? local : minute
  const { begin, end } = await start(folder, using.programs)
  const vanish = () => existsSync(folder) && renameSync(folder, away)
  // As if Drive was closed, but only after the download has begun.
  using.server.on('request', vanish)
  onTestFinished(() => void using.server.off('request', vanish))
  await begin(quality)
  expect(await end()).toMatchObject({
    ...{ type: 'failed', failure: { kind: 'folder' }, canResume: true },
  })
  using.server.off('request', vanish)
  renameSync(away, folder)
  using.requests.length = 0
  await begin(quality)
  expect(await end()).toMatchObject({ type: 'finished' })
  expect(using.requests).toEqual([])
  expect(readdirSync(folder)).toEqual([name])
})

it.each([
  ['whole', MKV, NAME],
  ['split', { ...MKV, split: {} }, 'Local clip [localvid_01]'],
] as const)('needs none either if the copy failed (%s)', async (_, quality, name) => {
  const folder = driveLetter()
  const using = quality === MKV ? local : minute
  const { begin, end } = await start(folder, using.programs)
  vi.mocked(copyIn).mockRejectedValueOnce(new Error('UNKNOWN: unknown error, write'))
  await begin(quality)
  const failed = { type: 'failed', failure: { kind: 'folder' }, canResume: true }
  expect(await end()).toMatchObject(failed)
  using.requests.length = 0
  await begin(quality)
  expect(await end()).toMatchObject({ type: 'finished' })
  expect(using.requests).toEqual([])
  expect(readdirSync(folder)).toEqual([name])
})

it('makes the chapters of a video on the PC', async () => {
  const folder = driveFolder()
  const { begin, end, half } = await start(folder, minute.programs)
  await begin({ ...MKV, split: {} })
  const event = await end()
  if (event.type !== 'finished') throw new Error(JSON.stringify(event))
  expect(half()).toEqual([])
  expect(event.files).toBe(2)
  const chapters = ['01 - One.mkv', '02 - Two.mkv']
  expect(readdirSync(join(folder, 'Local clip [localvid_01]'))).toEqual(chapters)
})

/** Programs that find a stream which is still running. */
async function liveFrom(name: string, tracks: Track[]): Promise<Programs> {
  const place = newFolder()
  const infoFile = join(place, 'info.json')
  writeFileSync(infoFile, JSON.stringify(streams.open(name, tracks)))
  const keep = await keepPlayers({ cache: join(place, 'cache'), plugins: join(place, 'plugins') })
  return {
    ...programs,
    ytDlp: { ...programs.ytDlp, keep, leadingArgs: ['--load-info-json', infoFile] },
  }
}

it('records a stream on the PC, and saves it in Drive at the end', async () => {
  const folder = driveLetter()
  const { backend, begin, end, half, recorded } = await start(
    folder,
    await liveFrom('drive', ['both']),
  )
  const jobId = await begin()
  await expect.poll(recorded, { timeout: 60_000 }).toBeGreaterThanOrEqual(3)
  await backend['download:finish']({ jobId })
  const event = await end()
  if (event.type !== 'finished') throw new Error(JSON.stringify(event))
  expect(half()).toEqual([])
  expect(readdirSync(folder)).toHaveLength(1)
  expect(look(event.file).seconds).toBeGreaterThanOrEqual(3)
})

it.each([
  ['Drive is away', MKV, false],
  ['Drive is full', MKV, true],
  [
    'Drive is full, after the sound was converted',
    { kind: 'audio', format: 'mp3', level: 'small' },
    true,
  ],
] as const)('keeps a recording if %s at the end', async (_, quality, isFull) => {
  const folder = driveLetter()
  const using = await liveFrom('kept', ['picture', 'sound'])
  const { backend, settings, begin, end, recorded } = await start(folder, using)
  const isSound = quality.kind === 'audio'
  const jobId = await begin(quality)
  await expect.poll(recorded, { timeout: 60_000 }).toBeGreaterThanOrEqual(3)
  if (isFull) vi.mocked(copyIn).mockRejectedValueOnce(new Error('ENOSPC: no space left on device'))
  else renameSync(folder, `${folder}-away`)
  await backend['download:finish']({ jobId })
  const kind = isFull ? 'disk-full' : 'folder'
  expect(await end()).toMatchObject({ type: 'failed', failure: { kind }, canMergeAgain: true })
  const [item] = await backend['unfinished:get']()
  expect(item).toMatchObject({ isRecording: true })
  // The user takes another folder, as the message says.
  const other = newFolder()
  settings.set({ saveFolder: other })
  expect(await backend['unfinished:save']({ id: item!.id })).toMatchObject({ ok: true })
  await expect.poll(() => readdirSync(other).join(), { timeout: 60_000 }).toMatch(/^A stream/)
  await expect.poll(() => backend['unfinished:get']()).toEqual([])
  const { codecs, seconds } = look(join(other, readdirSync(other)[0]!))
  expect(codecs).toEqual(isSound ? ['mp3'] : ['h264', 'aac'])
  expect(seconds).toBeGreaterThanOrEqual(3)
})

it('brings the unfinished files of an older version out of Drive', async () => {
  // It worked in the save folder, as Grabmux still does if it does not know the folder as one of Drive.
  const folder = newFolder()
  const database = openDatabase(':memory:')
  onTestFinished(() => void database.close())
  const old = await start(folder, local.programs, database)
  Object.assign(local, { stalls: true, sends: 4000 })
  const jobId = await old.begin()
  await expect.poll(() => [...old.seen.keys()].length, { timeout: 60_000 }).toBe(1)
  await expect
    .poll(() => readdirSync(join(folder, [...old.seen.keys()][0]!)).join(), { timeout: 60_000 })
    .toContain('.part')
  await old.backend['download:cancel']({ jobId, keepPartialFiles: true })
  local.stalls = false
  expect(readdirSync(folder)).toEqual([...old.seen.keys()])
  await old.backend.stopEverything()

  mkdirSync(join(folder, '.tmp.driveupload'))
  await expect.poll(() => driveOf(folder), { timeout: 10_000 }).toBe('folder')
  const next = await start(folder, local.programs, database)
  await next.begin()
  expect(await next.end()).toMatchObject({ type: 'finished' })
  expect(readdirSync(folder)).toEqual(['.tmp.driveupload', NAME])
})
