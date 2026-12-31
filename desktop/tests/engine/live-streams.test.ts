import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent, RequestInput } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { recordLive } from '@shared/backend/downloads/record-live'
import type { QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { look } from './local-minute'
import { serveStreams, type LocalStreams, type Track } from './local-stream'
import { ffmpeg, ffprobe } from './local-video'

const vendor = join(import.meta.dirname, '../../vendor')
const link = 'https://youtu.be/localvid_01'
const MKV: QualityChoice = { kind: 'best', container: 'mkv' }

let root: string
let streams: LocalStreams
let programs: Programs
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-recording-'))
  streams = await serveStreams(root)
  const version = 'test'
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  programs = {
    ytDlp: { path: join(vendor, 'yt-dlp', 'yt-dlp.exe'), version, keep },
    js: { path: join(vendor, 'deno', 'deno.exe'), version },
    ffmpeg: { path: ffmpeg, version },
    ffprobe: { path: ffprobe, version },
  }
}, 60_000)
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  streams.server.close()
  streams.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

type How = Parameters<LocalStreams['open']>[2]

/** Reads a stream with the real yt-dlp, as if somebody had pasted its link. */
async function open(name: string, tracks: Track[], how?: How) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const infoFile = join(root, `${name}.json`)
  writeFileSync(infoFile, JSON.stringify(streams.open(name, tracks, how)))
  const database = openDatabase(':memory:')
  const events: DownloadEvent[] = []
  const history = new HistoryStore(openDatabase(':memory:'))
  const ytDlp = { ...programs.ytDlp, leadingArgs: ['--load-info-json', infoFile] }
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve({ ...programs, ytDlp }),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    history,
    logFolder: join(root, `logs-${name}`),
    send: (event) => events.push(event),
  })
  backends.push(backend)
  const read = await backend['video:details']({ text: link })
  if (read.status !== 'ok') throw new Error(JSON.stringify(read))
  const start = async (quality: QualityChoice) => {
    const input: RequestInput<'download:start'> = { videoId: 'localvid_01', quality }
    const reply = await backend['download:start'](input)
    if (!reply.ok) throw new Error(reply.message)
    return reply.jobId
  }
  return { backend, events, saveFolder, history, video: read.video, start }
}
type Opened = Awaited<ReturnType<typeof open>>

const recordedIn = ({ events }: Opened) =>
  events.flatMap((event) => (event.type === 'progress' ? (event.progress.recorded ?? []) : []))
const hasRecorded = (opened: Opened, seconds: number) =>
  vi.waitFor(() => expect(recordedIn(opened).at(-1)?.seconds).toBeGreaterThanOrEqual(seconds), {
    timeout: 60_000,
    interval: 50,
  })

/** Waits for the end, and looks into the only file that is there then. */
async function saved({ events, saveFolder }: Opened) {
  const event = await vi.waitFor(
    () => {
      const last = events.find(({ type }) => type !== 'progress')
      if (!last) throw new Error('It still runs')
      return last
    },
    { timeout: 90_000, interval: 50 },
  )
  if (event.type !== 'finished') throw new Error(JSON.stringify(event))
  expect(readdirSync(saveFolder)).toHaveLength(1)
  return { ...event, ...look(event.file) }
}

describe.concurrent('recording a stream that is still running', () => {
  it('says that it is live, and saves it by itself when it ends', async () => {
    const opened = await open('ends', ['both'], { endsAfter: 12 })
    const { video, history, start } = opened
    expect(video).toMatchObject({ isLive: true, durationSeconds: null, subtitles: [] })
    // As much as an hour of it would be.
    expect(video.qualities).toMatchObject([{ resolution: 180, estimatedBytes: 225_000_000 }])
    await start(MKV)
    const { codecs, seconds, notes } = await saved(opened)
    expect(codecs).toEqual(['h264', 'aac'])
    expect(notes).toEqual([])
    const recorded = recordedIn(opened).at(-1)!
    expect(recorded.seconds).toBeGreaterThanOrEqual(8)
    expect(Math.abs(seconds - recorded.seconds)).toBeLessThanOrEqual(1)
    expect(recorded.bytes).toBeGreaterThan(10_000)
    expect(Math.abs(history.list()[0]!.durationSeconds! - seconds)).toBeLessThanOrEqual(1)
  })

  it.each([
    ['mkv', ['picture', 'sound'], MKV, ['h264', 'aac']],
    ['mp4', ['picture', 'sound'], { kind: 'compatible' }, ['h264', 'aac']],
    ['mp4', ['fragments'], { kind: 'compatible' }, ['h264', 'aac']],
    ['m4a', ['both'], { kind: 'audio' }, ['aac']],
    ['mp3', ['picture', 'sound'], { kind: 'audio', format: 'mp3' }, ['mp3']],
  ] as const)(
    'is ended by the user with an %s file of %j',
    async (ending, tracks, quality, codecs) => {
      const opened = await open(`${ending}-${tracks[0]}`, [...tracks])
      const jobId = await opened.start(quality)
      await hasRecorded(opened, 4)
      const began = Date.now()
      await opened.backend['download:finish']({ jobId })
      const result = await saved(opened)
      expect(Date.now() - began).toBeLessThan(15_000)
      expect(result.file).toMatch(new RegExp(`\\.${ending}$`))
      expect(result.codecs).toEqual(codecs)
      expect(result.seconds).toBeGreaterThanOrEqual(4)
    },
  )

  it('bridges a short loss of the connection', async () => {
    // The pieces stay listed for ten seconds, so that a busy PC has the time to come back to them.
    const outage = { after: 4, ms: 2000 }
    const opened = await open('short', ['both'], { endsAfter: 20, listed: 20, outage })
    await opened.start(MKV)
    const { seconds, notes } = await saved(opened)
    expect(notes).toEqual([])
    expect(seconds).toBeGreaterThanOrEqual(16)
  })

  it('goes on after a longer one, and says that a piece is missing', async () => {
    const opened = await open('long', ['both'], { endsAfter: 40, outage: { after: 4, ms: 8000 } })
    await opened.start(MKV)
    const { notes } = await saved(opened)
    expect(notes).toEqual(['live-gap'])
    expect(recordedIn(opened).at(-1)!.seconds).toBeGreaterThanOrEqual(12)
  })

  it('ends at the limit that the user chose', async () => {
    const opened = await open('limit', ['both'], { everyMs: 300, listed: 40 })
    await opened.start({ ...MKV, limit: { minutes: 1 } })
    const { seconds, notes } = await saved(opened)
    expect(notes).toEqual(['live-limit'])
    expect(seconds).toBeGreaterThanOrEqual(59)
    expect(seconds).toBeLessThan(75)
  })

  it('saves what there is when Grabmux closes', async () => {
    const opened = await open('closed', ['both'])
    await opened.start(MKV)
    await hasRecorded(opened, 3)
    expect(opened.backend.isRecording).toBe(true)
    await opened.backend.stopEverything()
    expect((await saved(opened)).seconds).toBeGreaterThanOrEqual(3)
  })

  it('keeps a recording that was cut off, and saves it later', async () => {
    const opened = await open('left', ['picture', 'sound'])
    const { backend, events } = opened
    const jobId = await opened.start(MKV)
    await hasRecorded(opened, 3)
    // As after a power cut: the files stay as they are.
    await backend['download:cancel']({ jobId, keepPartialFiles: true })
    const [item] = await backend['unfinished:get']()
    expect(item).toMatchObject({ videoId: 'localvid_01', isRecording: true })
    const again = await backend['download:start']({ videoId: 'localvid_01', quality: MKV })
    expect(again).toMatchObject({ ok: false, problem: 'cannot-record' })
    events.length = 0
    expect(await backend['unfinished:save']({ id: item!.id })).toMatchObject({ ok: true })
    const { codecs, seconds } = await saved(opened)
    expect(codecs).toEqual(['h264', 'aac'])
    expect(seconds).toBeGreaterThanOrEqual(3)
    expect(await backend['unfinished:get']()).toEqual([])
  })

  it('leaves nothing behind when the user does not want it', async () => {
    const opened = await open('unwanted', ['both'])
    const jobId = await opened.start(MKV)
    await hasRecorded(opened, 2)
    await opened.backend['download:cancel']({ jobId, keepPartialFiles: false })
    expect(opened.events.at(-1)?.type).toBe('cancelled')
    expect(readdirSync(opened.saveFolder)).toEqual([])
  })

  it('has no place in the queue', async () => {
    const { backend } = await open('queue', ['both'])
    const reply = await backend['queue:add']({ videoId: 'localvid_01', quality: MKV })
    expect(reply.ok).toBe(false)
  })

  it('ends before the drive is full', async () => {
    const workFolder = join(root, 'full')
    mkdirSync(workFolder)
    const run = recordLive({
      ...{ programs, video: { id: 'full' }, workFolder },
      settings: downloadSettings(MKV, [180]),
      infoJson: JSON.stringify(streams.open('full', ['both'])),
      freeBytes: () => Promise.resolve(1000),
    })
    expect(await run.result).toMatchObject({ code: 0, notes: ['live-full'] })
    expect(readdirSync(workFolder)).toContain('video.mkv')
  })
})
