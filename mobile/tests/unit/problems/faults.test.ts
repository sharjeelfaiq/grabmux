import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { SettingsStore } from '@shared/backend/database/settings'
import { LogFiles } from '@shared/backend/problems/log-files'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { RunOptions } from '@shared/backend/common/running'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import { startBackend } from '@/backend/start-backend'
import { openDatabase } from '@/backend/open-database'
import { DOWNLOADS, moveWithoutOverwriting, savedName } from '@/platform/saving'
import { runMadeUp, world } from '../../../../shared/tests/made-up-programs'
import { madeUp, useMadeUpEngine } from '../../made-up-engine'
import engine, { phone } from '../../native/engine'
import { videoInfo } from '../../video-info'

// Accidents in which Android itself plays no part. The programs are made up, and the files, the database
// and the code that differs from the PC are those of the phone app. docs/reliability.md lists them.
const mockPrograms = { run: runMadeUp, started: [] as string[] }
jest.mock('@platform/run-program', () => ({
  runProgram: (options: RunOptions) => {
    mockPrograms.started.push(options.file)
    return mockPrograms.run(options)
  },
}))
jest.mock('node:fs/promises', () => jest.requireActual('@/platform/node/fs-promises') as object)

const LINKS = ['https://youtu.be/v0000000001', 'https://youtu.be/v0000000002']
const best = { kind: 'best' } as const
const folder = join(phone.downloads, 'Grabmux')
const videos = () => (existsSync(folder) ? readdirSync(folder) : [])

beforeEach(() => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  Object.assign(world, { details: videoInfo('https://media.example'), hasFaults: false })
  useMadeUpEngine()
  Object.assign(mockPrograms, { run: runMadeUp, started: [] })
  rmSync(folder, { recursive: true, force: true })
  jest.useFakeTimers({
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'queueMicrotask',
      'performance',
      'hrtime',
    ],
  })
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

/** Lets the made-up clock run until it has happened. */
async function until(isReady: () => unknown): Promise<void> {
  for (let i = 0; i < 5000; i++) {
    if (await isReady()) return
    await jest.advanceTimersByTimeAsync(1000)
    await new Promise((done) => setImmediate(done))
  }
  throw new Error('It did not happen')
}

/** Never says a word, until somebody ends it. */
const hangs = () => {
  let end!: (result: { code: null; reason: 'stopped' }) => void
  const finished = new Promise<{ code: null; reason: 'stopped' }>((done) => (end = done))
  return { finished, stop: () => Promise.resolve(end({ code: null, reason: 'stopped' })) }
}

async function save(change: Partial<DownloadRequest>) {
  const run = downloadVideo({
    programs: madeUp,
    infoJson: JSON.stringify(world.details),
    video: { id: 'v0000000001', title: 'Kites', durationSeconds: 3 },
    saveFolder: DOWNLOADS,
    settings: downloadSettings(best, [180]),
    ...change,
  })
  let isOver = false
  void run.result.finally(() => (isOver = true))
  await until(() => isOver)
  return run.result
}

describe('a program that never answers', () => {
  it('keeps the streams that could not be joined, and joins them later', async () => {
    const workFolder = join(engine.folders().work, '.grabmux-joining')
    await engine.makeFolder(workFolder)
    for (const name of ['video.f243.webm', 'video.f251.webm']) {
      writeFileSync(join(workFolder, name), 'a stream')
    }
    mockPrograms.run = hangs
    const result = await save({ workFolder, mergeOnly: true })
    if (result.status !== 'failed') throw new Error(JSON.stringify(result))
    expect(await failureKind(result, 'youtube')).toBe('merge')
    expect(mockPrograms.started.map((file) => basename(file))).toEqual(['ffmpeg', 'ffmpeg'])
    expect(readdirSync(workFolder)).toHaveLength(2)

    mockPrograms.run = runMadeUp
    expect(await save({ workFolder, mergeOnly: true })).toMatchObject({ status: 'saved' })
    expect(videos()).toEqual(['Kites [v0000000001].mkv'])
  })

  it('saves the original sound when converting never ends', async () => {
    let isConverting = false
    mockPrograms.run = (options) =>
      isConverting && options.file === madeUp.ffmpeg.path ? hangs() : runMadeUp(options)
    const result = await save({
      settings: downloadSettings({ kind: 'audio', format: 'mp3', level: 'high' }, [180]),
      onConverting: () => (isConverting = true),
    })
    expect(result).toMatchObject({ status: 'saved', notes: ['original-sound'] })
    expect(videos()).toHaveLength(1)
    expect(videos()[0]).not.toMatch(/mp3$/)
  })
})

const NAME = 'faults.db'
const start = (databaseName = NAME) =>
  startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName,
    changePrograms: (programs) => programs,
  })

it('lists a finished file that Grabmux could not list any more, and saves it only once', async () => {
  const first = start()
  const { queue } = await first.client.addLinksToQueue({ links: [LINKS[0]!] })
  const { id, quality } = queue.items[0]!
  // As the app leaves it when Android ends it between the finished file and the history.
  const source = join(phone.root, 'finished')
  writeFileSync(source, 'whole')
  const file = await moveWithoutOverwriting(source, DOWNLOADS, 'First [v0000000001]', '.mp4')
  const database = openDatabase(NAME, engine.folders().files)
  new QueueStore(database).setState(id, 'running')
  const settings = new SettingsStore(database, DOWNLOADS)
  const video = { id: 'v0000000001', title: 'First', durationSeconds: 3 }
  settings.placed = {
    file,
    folder: join(engine.folders().work, '.grabmux-x'),
    video,
    quality,
  }
  settings.work = { at: Date.now(), by: 'unknown', items: [id], single: null }
  phone.endApp()

  const { client } = start()
  expect(await client.getHistory()).toMatchObject([{ title: 'First', videoId: 'v0000000001' }])
  const { items, cutOff } = await client.getQueue()
  expect(items.filter(({ state }) => state === 'waiting')).toEqual([])
  expect(cutOff).toBeUndefined()
  expect(videos().map((name) => name.replace(/\.mp4$/, ''))).toEqual([savedName(file)])
})

it('names the program that it cannot repair, and starts nothing', async () => {
  useMadeUpEngine().mockRestore()
  const usual = engine.prepare.bind(engine)
  jest.spyOn(engine, 'prepare').mockImplementation(async (repair) => {
    const paths = await usual(repair)
    // Neither the installed copy nor the one inside the app is whole.
    writeFileSync(paths.ytDlp, 'This is no program.')
    return paths
  })
  const { client } = start('broken.db')
  const answer = await client.readDetails(LINKS[0]!)
  expect(answer).toMatchObject({ failure: { kind: 'engine', program: 'yt-dlp' } })
  expect(mockPrograms.started).toEqual([])
})

it('says that a video is saved but not listed when the phone is full, and lists it later', async () => {
  const { client } = start('full.db')
  await client.addLinksToQueue({ links: LINKS })
  const database = new DatabaseSync(join(engine.folders().files, 'full.db'))
  // SQLite says this on a full phone.
  database.exec(
    `CREATE TRIGGER full BEFORE INSERT ON downloads
     BEGIN SELECT RAISE(FAIL, 'database or disk is full'); END`,
  )
  const notes: unknown[] = []
  client.onDownloadEvent((event) => event.type === 'finished' && notes.push(event.notes))
  await client.startQueue()
  await until(() => notes.length === 1)
  expect(notes).toEqual([['not-listed-full']])
  expect(await client.getHistory()).toEqual([])
  database.exec('DROP TRIGGER full')
  database.close()
  await until(async () => !(await client.getQueue()).isRunning)
  expect(videos()).toHaveLength(2)
  expect(await client.getHistory()).toHaveLength(2)
})

it('keeps no more than 200 logs, beginning with the oldest', async () => {
  const logs = join(phone.root, 'many-logs')
  await engine.makeFolder(logs)
  writeFileSync(join(logs, 'cleaned-1'), '')
  for (let i = 0; i < 260; i++) writeFileSync(join(logs, `${1_000_000_000_000 + i}-read.log`), 'x')
  const log = new LogFiles(logs).open('read')
  log.write('GET https://media.example/k3y?ip=203.0.113.7')
  const names = () => readdirSync(logs).filter((name) => name.endsWith('.log'))
  await until(() => names().length <= 201)
  expect(names()).not.toContain('1000000000000-read.log')
  expect(names()).toContain('1000000000259-read.log')
  await jest.advanceTimersByTimeAsync(1000)
  await log.close()
  expect(readFileSync(log.path, 'utf8')).toBe('GET https://media.example/...\n')
})
