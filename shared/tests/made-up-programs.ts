import { readFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { RunningProgram, RunOptions, RunResult } from '@shared/backend/common/running'

// Programs, an internet and a drive that are made up, for the long runs of both apps. Chance decides what
// goes wrong.
const MINUTE = 60_000

/** The same numbers in each run, so that a failure can be repeated. */
let seed = 0
/** How often it was decided whether something goes wrong. */
let turns = 0
export function beginWith(number: number): void {
  seed = number
  turns = 0
}
export function chance(): number {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}

export const world = {
  /** What yt-dlp says about a video. */
  details: {},
  /** How many made-up programs run. */
  running: 0,
  isOnline: true,
  hasRoom: true,
  isBlocked: false,
  hasFaults: true,
  /** Counts the times that Grabmux was opened. What an earlier one started, does nothing any more. */
  life: 0,
  happened: {} as Record<string, number>,
}
export const note = (what: string) => (world.happened[what] = (world.happened[what] ?? 0) + 1)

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

export const isPrivate = (id: string) => Number(id.slice(1)) % 60 === 0

/** What a program does: how long it takes, what it says, and how it ends. */
interface Plan {
  ms: number
  code: number
  out?: string
  error?: string
  write?: { name: string; text: string }
}
const HANGS: Plan = { ms: Infinity, code: 0 }

/** The rarest faults. Chance alone left one of them out in some runs, so each has a turn at the latest. */
const LATEST = [
  { turn: 200, what: 'drive full', luck: 0.085 },
  { turn: 250, what: 'bot check', luck: 0.092 },
  { turn: 300, what: 'stopped working', luck: 0.075 },
]
function nextLuck(): number {
  const luck = chance()
  turns++
  return LATEST.find(({ turn, what }) => turn === turns && !world.happened[what])?.luck ?? luck
}

/** One thing in ten goes wrong. */
function fault(): Plan | undefined {
  if (!world.isOnline) return { ms: 4000, code: 1, error: LOST }
  if (!world.hasRoom) return { ms: 500, code: 1, error: FULL }
  if (world.isBlocked) return { ms: 2000, code: 1, error: BOT }
  if (!world.hasFaults) return undefined
  const luck = nextLuck()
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
  const program = basename(file)
  if (program === 'ffprobe') {
    const text = readFileSync(args.at(-1)!.replace(/^file:/, ''), 'utf8')
    return { ms: 50, code: 0, out: text.startsWith('broken') ? '{}' : PROBED }
  }
  if (program === 'ffmpeg') {
    const target = args.at(-1)!
    if (target === '-') return { ms: 100, code: 0 }
    return { ms: 500, code: 0, write: { name: target.replace(/^file:/, ''), text: 'improved' } }
  }
  if (args.includes('--dump-single-json')) {
    const id = new URL(links![0]!).searchParams.get('v')!
    if (isPrivate(id) && world.isOnline) {
      return { ms: 1000, code: 1, error: `ERROR: [youtube] ${id}: Private video` }
    }
    const out = JSON.stringify({ ...world.details, id, title: `Video ${id}`, duration: 3 })
    return fault() ?? { ms: 2000, code: 0, out }
  }
  if (args.includes('--skip-download')) {
    const text = '1\n00:00:01,000 --> 00:00:02,000\nhello there\n'
    const write = { name: join(cwd!, `subs.${args[args.indexOf('--sub-langs') + 1]}.srt`), text }
    return fault() ?? { ms: 1000, code: 0, write }
  }
  const isBroken = world.hasFaults && chance() < 0.03
  if (isBroken) note('file broken')
  const write = { name: join(cwd!, 'video.mp4'), text: isBroken ? 'broken' : `whole ${cwd}` }
  return fault() ?? { ms: 5000 + chance() * 30_000, code: 0, write }
}

/** In place of runProgram of the app. */
export function runMadeUp(options: RunOptions): RunningProgram {
  const { life } = world
  const { ms, code, out, error, write } = planFor(options)
  let end!: (result: RunResult) => void
  const finished = new Promise<RunResult>((done) => (end = done))
  world.running++
  void finished.then(() => world.running--)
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
}
