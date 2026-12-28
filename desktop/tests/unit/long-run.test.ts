import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { OwnConnection } from '@shared/backend/internet/own-connection'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { openDatabase } from '../../src/main/database/open-database'
import { liveThroughAccidents } from '../../../shared/tests/long-run'
import { world } from '../../../shared/tests/made-up-programs'
import { testOptions } from '../engine/backend-options'
import { sample } from './samples'

// The backend, the database and the files are real.
vi.mock('@platform/run-program', async () => ({
  runProgram: (await import('../../../shared/tests/made-up-programs')).runMadeUp,
}))

let root: string
let folder: string
let backend: Backend
let database: ReturnType<typeof openDatabase>

function openGrabmux(file: string): void {
  world.life++
  database = openDatabase(file)
  const settings = new SettingsStore(database, folder)
  const program = (path: string) => ({ path, version: '1' })
  backend = new Backend({
    ...testOptions,
    programs: () =>
      Promise.resolve({
        ytDlp: program('yt-dlp'),
        js: program('deno'),
        ffmpeg: program('ffmpeg'),
        ffprobe: program('ffprobe'),
      }),
    settings,
    connection: new OwnConnection(
      settings,
      {
        use: () => undefined,
        systemProxy: () => Promise.resolve(null),
        reach: () => Promise.resolve(world.isOnline ? 'yes' : 'no'),
      } as never,
      { write: () => Promise.reject(new Error()), read: () => Promise.reject(new Error()) },
      join(root, 'proxy.bin'),
    ),
    queue: new QueueStore(database),
    history: new HistoryStore(database),
    failed: new FailedStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    send: () => undefined,
  })
}

/** The computer goes off in the middle of the work. What was written until then is there afterwards. */
async function switchOff(): Promise<void> {
  const next = join(root, `after-${world.life}.db`)
  database.prepare('VACUUM INTO ?').run(next)
  world.life++
  const old = [backend, database] as const
  await old[0].stopEverything()
  old[1].close()
  openGrabmux(next)
}

beforeEach(() => {
  setFlagsFromString('--expose-gc')
  world.details = JSON.parse(sample('4k.json')) as object
  root = mkdtempSync(join(tmpdir(), 'grabmux-long-'))
  folder = join(root, 'videos')
  mkdirSync(folder)
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  })
})
afterEach(async () => {
  vi.useRealTimers()
  await backend.stopEverything()
  database.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const memory = () => {
  ;(runInNewContext('gc') as () => void)()
  return process.memoryUsage().heapUsed / 1024 / 1024
}

it('loses no video in eight hours in which much goes wrong', { timeout: 280_000 }, async () => {
  openGrabmux(join(root, 'grabmux.db'))
  const { history, growth, ...found } = await liveThroughAccidents({
    backend: () => backend,
    advance: (ms) => vi.advanceTimersByTimeAsync(ms),
    switchOff,
    files: () =>
      readdirSync(folder, { withFileTypes: true }).map((one) =>
        one.isFile() ? readFileSync(join(folder, one.name), 'utf8') : one.name,
      ),
    memory,
  })
  expect(found).toEqual({
    tooLittle: null,
    lost: [],
    listedTwice: 0,
    otherFiles: 0,
    broken: [],
    unnamed: [],
  })
  expect(history.every(({ file }) => existsSync(file))).toBe(true)
  expect(growth).toBeLessThan(1.2)
})
