import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import type { Connection } from '@shared/backend/internet/connection'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

const SECONDS = 20
const MB = 1024 * 1024
/** Noise, because everything else would become a very small file. */
const PICTURE = [
  ...['-f', 'lavfi', '-i', `testsrc2=size=320x180:rate=25:duration=${SECONDS}`],
  ...['-vf', 'noise=alls=40:allf=t', '-pix_fmt', 'yuv420p', '-g', '25', '-b:v', '1200k'],
]
const best = { kind: 'compatible' } as const

let root: string
let local: LocalVideo
let bytes: number
/** Where the server was asked to begin, for each answer of the picture. */
const starts: number[] = []
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-speed-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const file = makeMedia(join(server, 'h264.mp4'), [...PICTURE, '-c:v', 'libopenh264'])
    bytes = statSync(file).size
    info['duration'] = SECONDS
    for (const one of info['formats'] as { vcodec: string; tbr?: number }[]) {
      one.tbr = one.vcodec === 'none' ? 1 : bytes / 125 / SECONDS
    }
  })
  local.server.on('request', ({ url, headers }: { url: string; headers: { range?: string } }) => {
    if (url === '/h264.mp4') starts.push(Number(/bytes=(\d+)/.exec(headers.range ?? '')?.[1] ?? 0))
  })
  const plugin = { cache: join(root, 'cache'), plugins: join(root, 'plugins') }
  local.programs.ytDlp.keep = await keepPlayers(plugin)
}, 60_000)
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  local.server.closeAllConnections()
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

async function begin(name: string, speedLimit: number | null, quality: QualityChoice = best) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const events: DownloadEvent[] = []
  const settings = new SettingsStore(database, saveFolder)
  settings.set({ speedLimit, onlyFreeConnection: true })
  let connect: (now: Connection) => void = () => undefined
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings,
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, `logs-${name}`),
    retrySleep: '0.1',
    watchConnection: (tell) => {
      connect = tell
      tell('free')
      return () => undefined
    },
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
  if (!reply.ok) throw new Error(reply.message)
  const began = Date.now()
  const reports = () => events.flatMap((one) => (one.type === 'progress' ? [one.progress] : []))
  return {
    backend,
    saveFolder,
    jobId: reply.jobId,
    reports,
    connect: (now: Connection) => connect(now),
    /** Until this much of it is there. */
    reach: (percent: number) =>
      vi.waitFor(() => expect(reports().at(-1)?.percent ?? 0).toBeGreaterThan(percent), {
        timeout: 90_000,
        interval: 50,
      }),
    /** How many seconds it took. */
    end: async () => {
      const ended = () => {
        const last = events.findLast(({ type }) => type !== 'progress')
        if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
      }
      await vi.waitFor(ended, { timeout: 90_000, interval: 50 })
      return (Date.now() - began) / 1000
    },
  }
}

describe('a speed limit', () => {
  it('is kept, and the time left counts with it', async () => {
    const limit = 0.5
    const { reports, end } = await begin('kept', limit)
    expect(await end()).toBeGreaterThan((bytes / MB / limit) * 0.8)
    const middle = reports().find(({ percent }) => (percent ?? 0) > 30)!
    expect(middle).toMatchObject({ step: 'video', speedLimit: limit })
    expect(middle.bytesPerSecond).toBeLessThan(limit * MB * 1.15)
    const left = bytes * (1 - middle.streamPercent! / 100)
    expect(middle.secondsLeft).toBeGreaterThan((left / MB / limit) * 0.8)
    // Joining and checking have nothing to do with it.
    expect(reports().at(-1)).not.toHaveProperty('speedLimit')
  })

  it('can be taken away while a video is downloaded, which goes on from its files', async () => {
    const { backend, jobId, reports, reach, end, saveFolder } = await begin('lifted', 0.1)
    await reach(5)
    starts.length = 0
    await backend['download:lift-limit']({ jobId })
    expect(await end()).toBeLessThan((bytes / MB / 0.1) * 0.7)
    expect(starts[0]).toBeGreaterThan(0)
    expect(reports().at(-1)).not.toHaveProperty('speedLimit')
    expect(reports().at(-1)).not.toHaveProperty('restarted')
    expect(readdirSync(saveFolder)).toHaveLength(1)
  })

  it('also counts for a part, which FFmpeg downloads', async () => {
    const part = { start: 2, end: 14 }
    const limit = 0.3
    const { reports, end } = await begin('part', limit, { kind: 'compatible', part })
    expect(await end()).toBeGreaterThan((((bytes / MB) * 12) / SECONDS / limit) * 0.7)
    expect(reports().some((one) => one.speedLimit === limit)).toBe(true)
  })

  it('stays as it is after a change of the connection', async () => {
    const { backend, jobId, reports, reach, connect, end } = await begin('changed', 0.1)
    const isHeld = async () => expect((await backend['queue:get']()).hold).not.toBeNull()
    await reach(3)
    connect('costs-data')
    await vi.waitFor(isHeld, { timeout: 90_000 })
    const before = reports().length
    starts.length = 0
    connect('free')
    await vi.waitFor(() => expect(starts[0]).toBeGreaterThan(0), { timeout: 90_000 })
    await vi.waitFor(() => expect(reports().at(-1)).toMatchObject({ speedLimit: 0.1 }))
    expect(reports().length).toBeGreaterThan(before)

    // Once the user has taken it away, it does not come back with the next change.
    const queued = (await backend['queue:get']()).items[0]!.jobId!
    expect(queued).not.toBe(jobId)
    local.stalls = true
    await backend['download:lift-limit']({ jobId: queued })
    connect('costs-data')
    await vi.waitFor(isHeld, { timeout: 90_000 })
    local.stalls = false
    const lifted = reports().length
    connect('free')
    await end()
    expect(
      reports()
        .slice(lifted)
        .some((one) => one.speedLimit),
    ).toBe(false)
  })
})
