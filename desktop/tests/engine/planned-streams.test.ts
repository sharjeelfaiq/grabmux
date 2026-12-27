import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPlayers } from '@shared/backend/engines/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { serveStreams, type LocalStreams } from './local-stream'
import { makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

// When Grabmux looks is in tests/unit/planned-streams.test.ts. This is what it does with the real
// programs when a stream starts while something else is being downloaded.
const PICTURE = [
  ...['-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=25:duration=20'],
  ...['-vf', 'noise=alls=40:allf=t', '-pix_fmt', 'yuv420p', '-g', '25', '-b:v', '1200k'],
]
const quality = { kind: 'compatible' } as const

let root: string
let streams: LocalStreams
let local: LocalVideo
/** What yt-dlp reads: the usual video, or the stream. */
let programs: Programs
let live: Programs
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-planned-'))
  const server = join(root, 'server')
  mkdirSync(join(root, 'streams'))
  streams = await serveStreams(join(root, 'streams'))
  local = await serveLocalVideo(server, (info) => {
    makeMedia(join(server, 'h264.mp4'), [...PICTURE, '-c:v', 'libopenh264'])
    info['duration'] = 20
  })
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  local.programs.ytDlp.keep = keep
  const infoFile = join(root, 'live.json')
  const info = streams.open('kites', ['picture', 'sound'])
  writeFileSync(infoFile, JSON.stringify({ ...info, id: 'kites_00001' }))
  const leadingArgs = ['--load-info-json', infoFile]
  live = { ...local.programs, ytDlp: { ...local.programs.ytDlp, leadingArgs } }
}, 60_000)
afterAll(() => {
  for (const server of [local.server, streams.server]) {
    server.closeAllConnections()
    server.close()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

let saveFolder: string
let events: DownloadEvent[]
let settings: SettingsStore
let backend: Backend
beforeEach(async ({ task }) => {
  saveFolder = join(root, `save-${task.id.replaceAll(/\W/g, '')}`)
  mkdirSync(saveFolder)
  events = []
  programs = local.programs
  const database = openDatabase(':memory:')
  settings = new SettingsStore(database, saveFolder)
  // Slow enough to be still running when the stream starts.
  settings.set({ speedLimit: 0.25 })
  backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(programs),
    settings,
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
})
afterEach(() => backend.stopEverything())

const state = () => backend['queue:get']()
const wait = { timeout: 40_000, interval: 50 }
/** The start of a stream that Grabmux waits for. */
async function begin() {
  await vi.waitFor(() => expect(events.length).toBeGreaterThan(2), wait)
  programs = live
  const facts = { videoId: 'kites_00001', title: 'A stream', startsAt: Date.now() - 1 }
  expect(await backend['planned:add']({ ...facts, isPremiere: false })).toBeNull()
  backend.startPlanned()
  const { jobId, video } = await vi.waitFor(async () => {
    const { recording } = await state()
    // Before that, it can be the download that the user started without the queue.
    if (recording?.video.id !== 'kites_00001') throw new Error('It does not record')
    return recording
  }, wait)
  expect(video).toMatchObject({ id: 'kites_00001', isLive: true })
  const seconds = () =>
    events.flatMap((one) =>
      one.type === 'progress' && one.jobId === jobId ? (one.progress.recorded?.seconds ?? 0) : [],
    )
  await vi.waitFor(() => expect(seconds().at(-1)).toBeGreaterThanOrEqual(3), wait)
  return jobId
}
/** Ends the recording, and answers with all files when what was there before is saved too. */
async function end(jobId: string) {
  settings.set({ speedLimit: null })
  await backend['download:finish']({ jobId })
  expect((await state()).recording).toBeUndefined()
  expect((await state()).planned).toEqual([])
  await vi.waitFor(async () => {
    expect(readdirSync(saveFolder)).toHaveLength(2)
    expect((await state()).isRunning).toBe(false)
  }, wait)
  return readdirSync(saveFolder).sort()
}
const FILES = [
  expect.stringMatching(/^A stream .*\[kites_00001\]\.mp4$/),
  expect.stringContaining('[localvid_01].mp4'),
]

describe('a stream that starts while something is downloaded', () => {
  it('is recorded first, and the queue goes on after it', { timeout: 90_000 }, async () => {
    await backend['queue:add']({ videoId: 'localvid_01', quality })
    await backend['queue:start']()
    const jobId = await begin()
    expect((await state()).items).toMatchObject([{ videoId: 'localvid_01' }])
    expect(await end(jobId)).toEqual(FILES)
  })

  it('also when the user started that without the queue', { timeout: 90_000 }, async () => {
    const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
    expect(reply.ok).toBe(true)
    const jobId = await begin()
    expect(events).toContainEqual(expect.objectContaining({ type: 'cancelled', waits: true }))
    expect(await end(jobId)).toEqual(FILES)
  })

  it('waits while the user records another stream', { timeout: 60_000 }, async () => {
    programs = live
    await backend['video:details']({ text: 'https://youtu.be/kites_00001' })
    const reply = await backend['download:start']({ videoId: 'kites_00001', quality })
    expect(reply.ok).toBe(true)
    const facts = { videoId: 'kites_00002', title: 'Another', startsAt: Date.now() - 1 }
    await backend['planned:add']({ ...facts, isPremiere: false })
    backend.startPlanned()
    await vi.waitFor(async () => {
      const [planned] = (await state()).planned ?? []
      expect(planned).toMatchObject({
        phase: 'late',
        message: 'Another stream is being recorded.',
      })
    }, wait)
    if (reply.ok) await backend['download:cancel']({ ...reply, keepPartialFiles: false })
  })
})
