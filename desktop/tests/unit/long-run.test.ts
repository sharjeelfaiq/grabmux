import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QueueState } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { OwnConnection } from '@shared/backend/proxy/own-connection'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { RunningProgram, RunOptions, RunResult } from '@shared/backend/running'
import { linkTo } from '@shared/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from '../engine/backend-options'
import { sample } from './samples'

// Eight hours of downloads in half a minute. The backend, the database and the files are real. The
// programs, the internet and the clock are made up, and chance decides what goes wrong.
const HOURS = 8
const VIDEOS = 260
const MINUTE = 60_000
/** So many kinds of accidents are below. */
const KINDS = 8

/** The same numbers in each run, so that a failure can be repeated. */
let seed = 0
function chance(): number {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}

const world = {
  isOnline: true,
  hasRoom: true,
  isBlocked: false,
  hasFaults: true,
  /** Counts the times that Grabmux was opened. What an earlier one started, does nothing any more. */
  life: 0,
  happened: {} as Record<string, number>,
}
const note = (what: string) => (world.happened[what] = (world.happened[what] ?? 0) + 1)

const details = JSON.parse(sample('4k.json')) as object
const PROBED = JSON.stringify({
  streams: [
    { codec_type: 'video', codec_name: 'av1', width: 1920, height: 1080, avg_frame_rate: '30/1' },
    { codec_type: 'audio', codec_name: 'opus' },
  ],
  format: { duration: '3' },
})
const LOST =
  'ERROR: [download] Got error: 20000 bytes read, 1612238 more expected. Giving up after 3 retries'
const FULL = 'ERROR: unable to write data: [Errno 28] No space left on device'
const BOT = 'ERROR: [youtube] x: Sign in to confirm you’re not a bot.'

const isPrivate = (id: string) => Number(id.slice(1)) % 60 === 0

/** What a program does: how long it takes, what it says, and how it ends. */
interface Plan {
  ms: number
  code: number
  out?: string
  error?: string
  write?: { name: string; text: string }
}
const HANGS: Plan = { ms: Infinity, code: 0 }

/** One thing in ten goes wrong. */
function fault(): Plan | undefined {
  if (!world.isOnline) return { ms: 4000, code: 1, error: LOST }
  if (!world.hasRoom) return { ms: 500, code: 1, error: FULL }
  if (world.isBlocked) return { ms: 2000, code: 1, error: BOT }
  if (!world.hasFaults) return undefined
  const luck = chance()
  const ms = 1000 + chance() * 20_000
  if (luck < 0.04) {
    note('internet lost')
    world.isOnline = false
    setTimeout(() => (world.isOnline = true), chance() * 15 * MINUTE)
    return { ms, code: 1, error: LOST }
  }
  if (luck < 0.06) {
    note('ended without a word')
    return { ms, code: 1 }
  }
  if (luck < 0.075) {
    note('ended by the system')
    return { ms, code: 137 }
  }
  if (luck < 0.085) {
    note('stopped working')
    return HANGS
  }
  if (luck < 0.092) {
    note('drive full')
    world.hasRoom = false
    return { ms, code: 1, error: FULL }
  }
  if (luck < 0.1) {
    note('bot check')
    world.isBlocked = true
    return { ms, code: 1, error: BOT }
  }
  return undefined
}

function planFor({ file, args, cwd, links }: RunOptions): Plan {
  if (file === 'ffprobe') {
    const text = readFileSync(args.at(-1)!.replace(/^file:/, ''), 'utf8')
    return { ms: 50, code: 0, out: text.startsWith('broken') ? '{}' : PROBED }
  }
  if (file === 'ffmpeg') {
    const target = args.at(-1)!
    if (target === '-') return { ms: 100, code: 0 }
    return { ms: 500, code: 0, write: { name: target.replace(/^file:/, ''), text: 'improved' } }
  }
  if (args.includes('--dump-single-json')) {
    const id = new URL(links![0]!).searchParams.get('v')!
    if (isPrivate(id) && world.isOnline) {
      return { ms: 1000, code: 1, error: `ERROR: [youtube] ${id}: Private video` }
    }
    const out = JSON.stringify({ ...details, id, title: `Video ${id}`, duration: 3 })
    return fault() ?? { ms: 2000, code: 0, out }
  }
  const isBroken = world.hasFaults && chance() < 0.03
  if (isBroken) note('file broken')
  const write = { name: join(cwd!, 'video.mp4'), text: isBroken ? 'broken' : `whole ${cwd}` }
  return fault() ?? { ms: 5000 + chance() * 30_000, code: 0, write }
}

vi.mock('@platform/run-program', () => ({
  runProgram: (options: RunOptions): RunningProgram => {
    const { life } = world
    const { ms, code, out, error, write } = planFor(options)
    let end!: (result: RunResult) => void
    const finished = new Promise<RunResult>((done) => (end = done))
    running++
    void finished.then(() => running--)
    const timer =
      ms !== Infinity &&
      setTimeout(async () => {
        // The computer was switched off meanwhile.
        if (life !== world.life) return
        if (write) await writeFile(write.name, write.text)
        if (out) options.onLine?.(out, 'stdout')
        if (error) options.onLine?.(error, 'stderr')
        end({ code, reason: 'exited' })
      }, ms)
    const stop = () => {
      if (timer) clearTimeout(timer)
      end({ code: null, reason: 'stopped' })
      return Promise.resolve()
    }
    const limit = options.timeLimitMs
    if (limit) setTimeout(() => end({ code: null, reason: 'time-limit' }), limit)
    return { finished, stop }
  },
}))

let root: string
let folder: string
let backend: Backend
let queue: QueueState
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
    sendQueue: (state) => (queue = state),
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

const realImmediate = setImmediate
/** How many made-up programs run. */
let running = 0

/**
 * Lets time pass. What Grabmux does with files between two programs takes real time, so the clock waits
 * for the next program. If none comes, there is nothing to do.
 */
async function pass(ms: number): Promise<void> {
  let isIdle = false
  for (let i = 0; i < ms; i += 1000) {
    await vi.advanceTimersByTimeAsync(1000)
    const begin = performance.now()
    while (!isIdle && running === 0) {
      await new Promise((done) => realImmediate(done))
      // A busy computer needs longer between two programs of one download.
      isIdle = performance.now() - begin > (backend.isDownloading ? 3000 : 100)
    }
    if (running > 0) isIdle = false
  }
}

/** Somebody who looks now and then, and presses what Grabmux offers. */
async function lookAt(): Promise<void> {
  if (!world.hasRoom && chance() < 0.2) world.hasRoom = true
  if (world.isBlocked && chance() < 0.1) world.isBlocked = false
  queue = await backend['queue:get']()
  if (!queue.isRunning && world.hasRoom && !world.isBlocked) {
    // The button is called "Try YouTube again".
    if (queue.stop) await backend['bot-check:forget']({ site: 'youtube' })
    queue = await backend['queue:start']()
  }
  for (const { id, state, failure } of queue.items) {
    if (state === 'failed' && failure !== 'private') await backend['queue:retry']({ id })
  }
}

beforeEach(() => {
  setFlagsFromString('--expose-gc')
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
  // Another number tries other accidents.
  seed = Number(process.env['GRABMUX_SEED'] ?? 20261227)
  openGrabmux(join(root, 'grabmux.db'))
  const ids = Array.from({ length: VIDEOS }, (_, i) => `v${String(i + 1).padStart(10, '0')}`)
  for (let i = 0; i < ids.length; i += 100) {
    await backend['queue:add-links']({ links: ids.slice(i, i + 100).map(linkTo) })
  }
  /** Once in each hour, in megabytes. */
  const used: number[] = []
  const start = Date.now()
  const isEnough = () =>
    Date.now() > start + HOURS * 60 * MINUTE &&
    Object.keys(world.happened).length === KINDS &&
    readdirSync(folder).length > VIDEOS / 3
  // A slow computer gets less done in this time, and needs more of it.
  while (!isEnough() && Date.now() < start + 3 * HOURS * 60 * MINUTE) {
    await pass(5 * MINUTE)
    await lookAt()
    const { runningTitle } = backend.queue
    if (runningTitle && chance() < 0.1) {
      note('switched off while saving')
      await switchOff()
    }
    if (Math.floor((Date.now() - start) / (60 * MINUTE)) >= used.length) used.push(memory())
  }
  // Otherwise too little was tested.
  expect(isEnough()).toBe(true)
  // The first hour fills what is kept on purpose.
  expect(used.at(-1)! / used[1]!).toBeLessThan(1.2)
  world.hasFaults = false
  world.isBlocked = false
  world.isOnline = world.hasRoom = true
  for (let i = 0; i < 600; i++) {
    await lookAt()
    if (!queue.items.some(({ state }) => state === 'waiting' || state === 'running')) break
    await pass(MINUTE)
  }
  const wanted = ids.filter((id) => !isPrivate(id))
  const saved = await backend['history:get']()
  const found = new Set(saved.map(({ videoId }) => videoId))
  expect(wanted.filter((id) => !found.has(id))).toEqual([])
  expect(saved).toHaveLength(wanted.length)
  expect(saved.every(({ file }) => existsSync(file))).toBe(true)
  const states = new Map(queue.items.map(({ videoId, state }) => [videoId, state]))
  expect(ids.filter(isPrivate).every((id) => states.get(id) === 'failed')).toBe(true)
  // Nothing is there twice, broken or half finished.
  const files = readdirSync(folder)
  expect(files).toHaveLength(wanted.length)
  expect(files.filter((name) => readFileSync(join(folder, name), 'utf8') !== 'improved')).toEqual(
    [],
  )
})
