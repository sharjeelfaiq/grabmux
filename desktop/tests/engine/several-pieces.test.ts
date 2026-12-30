import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import type { Settings } from '@shared/messages/settings'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { look } from './local-minute'
import { ffmpeg, ffprobe, makeMedia } from './local-video'

const PIECES = 24
/** How long the server thinks before it sends a piece. */
const THINKS_MS = 250
const vendor = join(import.meta.dirname, '../../vendor')

/** How the server behaves. Each test has a name of its own in the addresses. */
interface Site {
  open: number
  most: number
  asked: string[]
  /** Answers only one request at a time. */
  refuses?: boolean
  refused: number
  /** When the first piece was asked for, and when the last one was sent. */
  began?: number
  ended?: number
}
const sites = new Map<string, Site>()
let root: string
let media: string
let server: Server
let base: string
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-pieces-'))
  media = join(root, 'media')
  mkdirSync(media)
  makeMedia(join(media, 'all.m3u8'), [
    ...['-f', 'lavfi', '-i', `testsrc=size=320x180:rate=15:duration=${PIECES}`],
    ...['-f', 'lavfi', '-i', `sine=frequency=440:duration=${PIECES}`],
    ...['-c:v', 'libopenh264', '-g', '15', '-c:a', 'aac', '-f', 'hls', '-hls_time', '1'],
    ...['-hls_list_size', '0', '-hls_segment_filename', join(media, 'piece%d.ts')],
  ])
  makeMedia(join(media, 'whole.mp4'), ['-i', join(media, 'all.m3u8'), '-c', 'copy'])
  server = createServer((request, response) => {
    const [, name = '', file = ''] = (request.url ?? '').split('/')
    const site = sites.get(name)
    if (!site) return response.writeHead(404).end()
    const from = Number(/bytes=(\d+)/.exec(request.headers.range ?? '')?.[1] ?? 0)
    const isSlow = file === 'slow.mp4'
    const whole = readFileSync(join(media, isSlow ? 'whole.mp4' : file))
    const body = whole.subarray(from)
    site.asked.push(`${file} ${from}`)
    if (!file.endsWith('.ts')) {
      response.writeHead(from ? 206 : 200, {
        'Content-Length': body.length,
        'Accept-Ranges': 'bytes',
        ...(from && { 'Content-Range': `bytes ${from}-${whole.length - 1}/${whole.length}` }),
      })
      if (!isSlow) return response.end(body)
      let sent = 0
      const timer = setInterval(() => {
        response.write(body.subarray(sent, sent + 2000))
        sent += 2000
      }, 250)
      return response.on('close', () => clearInterval(timer))
    }
    if (site.refuses && site.open > 0) {
      site.refused++
      return response.writeHead(429).end()
    }
    site.open++
    site.began ??= Date.now()
    site.most = Math.max(site.most, site.open)
    response.on('close', () => {
      site.open--
      site.ended = Date.now()
    })
    setTimeout(
      () => response.writeHead(200, { 'Content-Length': body.length }).end(body),
      THINKS_MS,
    )
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  server.closeAllConnections()
  server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

/** What yt-dlp says about the video, whose stream has this address. */
const describeVideo = (name: string, file: string) =>
  writeFileSync(
    join(root, `${name}.json`),
    JSON.stringify({
      ...{ _type: 'video', id: 'localvid_01', title: 'Pieces', duration: PIECES },
      ...{ extractor: 'youtube', extractor_key: 'Youtube', webpage_url: `${base}/${name}/watch` },
      formats: [
        {
          ...{ format_id: 'a', url: `${base}/${name}/${file}`, ext: 'mp4' },
          protocol: file.endsWith('m3u8') ? 'm3u8_native' : 'http',
          ...{ vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180 },
        },
      ],
    }),
  )

async function begin(name: string, change: Partial<Settings> = {}, how: Partial<Site> = {}) {
  const site: Site = { open: 0, most: 0, asked: [], refused: 0, ...how }
  sites.set(name, site)
  const file = name === 'slow' ? 'slow.mp4' : 'all.m3u8'
  describeVideo(name, file)
  const saveFolder = join(root, `saved-${name}`)
  mkdirSync(saveFolder)
  const settings = new SettingsStore(openDatabase(':memory:'), saveFolder)
  settings.set(change)
  const version = 'test'
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  const programs: Programs = {
    ytDlp: {
      path: join(vendor, 'yt-dlp', 'yt-dlp.exe'),
      keep,
      ...{ version, leadingArgs: ['--load-info-json', join(root, `${name}.json`)] },
    },
    js: { path: join(vendor, 'deno', 'deno.exe'), version },
    ffmpeg: { path: ffmpeg, version },
    ffprobe: { path: ffprobe, version },
  }
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(programs),
    settings,
    logFolder: join(root, `logs-${name}`),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const start = async () => {
    events.length = 0
    const quality = { kind: 'compatible' } as const
    const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
    if (!reply.ok) throw new Error(reply.message)
    return reply.jobId
  }
  /** How many seconds it took. */
  const save = async () => {
    const began = Date.now()
    await start()
    const ended = () => {
      const last = events.findLast(({ type }) => type !== 'progress')
      if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
    }
    await vi.waitFor(ended, { timeout: 90_000, interval: 50 })
    return (Date.now() - began) / 1000
  }
  const saved = () => look(join(saveFolder, readdirSync(saveFolder).at(-1)!))
  return { backend, site, events, start, save, saved, saveFolder }
}

describe.concurrent('a video that comes in pieces', () => {
  it('is downloaded faster with several at once, unless the user does not want that', async () => {
    const several = await begin('several')
    await several.save()
    expect(several.site.most).toBe(4)
    expect(several.saved()).toMatchObject({ codecs: ['h264', 'aac'], seconds: PIECES })
    const single = await begin('single', { severalPieces: false })
    await single.save()
    // Without the start of the programs, which takes longer on a busy PC.
    const took = ({ began = 0, ended = 0 }: Site) => ended - began
    expect(took(single.site)).toBeGreaterThan(took(several.site) + 2000)
    expect(single.site.most).toBe(1)
  })

  it('comes one after the other when the site refuses more, also the next time', async () => {
    const { site, save, saved, events } = await begin('refuses', {}, { refuses: true })
    await save()
    expect(site.refused).toBeGreaterThan(0)
    expect(saved()).toMatchObject({ codecs: ['h264', 'aac'], seconds: PIECES })
    expect(events.some((one) => one.type === 'progress' && one.progress.retry)).toBe(false)
    const { refused } = site
    await save()
    expect(site.refused).toBe(refused)
  })

  it('can be stopped at once, and goes on from the pieces that are there', async () => {
    const { backend, site, events, start, save, saved } = await begin('stopped')
    const jobId = await start()
    await vi.waitFor(() => expect(site.asked.length).toBeGreaterThan(14), { timeout: 90_000 })
    const began = Date.now()
    await backend['download:cancel']({ jobId, keepPartialFiles: true })
    expect(Date.now() - began).toBeLessThan(2000)
    expect(events.at(-1)).toMatchObject({ type: 'cancelled' })
    site.asked.length = 0
    await save()
    const pieces = site.asked.filter((one) => one.includes('.ts'))
    expect(pieces.length).toBeLessThan(PIECES - 5)
    expect(saved()).toMatchObject({ codecs: ['h264', 'aac'], seconds: PIECES })
  })

  it('comes one after the other with a speed limit', async () => {
    const { site, save } = await begin('limited', { speedLimit: 50 })
    await save()
    expect(site.most).toBe(1)
  })
})

it.concurrent('asks once for new addresses when a download is extremely slow', async () => {
  const { site, save, saved, events } = await begin('slow')
  const saving = save()
  await vi.waitFor(() => expect(site.asked).toContain('slow.mp4 0'), { timeout: 90_000 })
  describeVideo('slow', 'whole.mp4')
  await saving
  // It went on from what was there.
  const [, next] = site.asked.filter((one) => one.includes('.mp4'))
  expect(next).toMatch(/^whole\.mp4 [1-9]/)
  expect(saved()).toMatchObject({ codecs: ['h264', 'aac'], seconds: PIECES })
  expect(events.some((one) => one.type === 'progress' && one.progress.restarted)).toBe(false)
})
