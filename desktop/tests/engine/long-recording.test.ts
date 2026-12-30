import { createReadStream, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import type { DownloadEvent } from '../../../shared/src/api'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

// Like Twitch and Kick send their recordings: one list of many pieces, with picture and sound together.
const HOURS = 5
const SECONDS = HOURS * 3600
const PIECES = SECONDS / 20

let root: string
let server: Server
let local: LocalVideo
const asked: string[] = []
/** After so many pieces, the server sends nothing more. */
let stallsAfter = Infinity

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-recording-'))
  const pieces = join(root, 'pieces')
  mkdirSync(pieces)
  const input = (source: string) => ['-f', 'lavfi', '-t', `${SECONDS}`, '-i', source]
  makeMedia(join(pieces, 'all.m3u8'), [
    ...input('color=size=64x36:rate=1'),
    ...input('anullsrc=r=8000:cl=mono'),
    ...['-c:v', 'libopenh264', '-g', '20', '-c:a', 'aac', '-b:a', '8k'],
    ...['-hls_time', '20', '-hls_list_size', '0', '-hls_segment_filename', join(pieces, '%d.ts')],
  ])
  server = createServer((request, response) => {
    const name = (request.url ?? '').slice(1)
    const file = join(pieces, name)
    if (!/^[a-z0-9.]+$/.test(name) || !existsSync(file)) return response.writeHead(404).end()
    if (name.endsWith('.ts')) asked.push(name)
    if (asked.length <= stallsAfter) createReadStream(file).pipe(response)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/all.m3u8`
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    const codecs = { vcodec: 'avc1.4D401F', acodec: 'mp4a.40.2', width: 64, height: 36, fps: 1 }
    const format = { format_id: '1080p60', url, ext: 'mp4', protocol: 'm3u8_native', tbr: 10 }
    Object.assign(info, {
      id: 'v900000001',
      title: 'Kites all day',
      duration: SECONDS,
      extractor: 'twitch:vod',
      extractor_key: 'TwitchVod',
      webpage_url: 'https://www.twitch.tv/videos/900000001',
      formats: [{ ...format, ...codecs }],
    })
  })
  const plugin = { cache: join(root, 'cache'), plugins: join(root, 'plugins') }
  local.programs.ytDlp.keep = await keepPlayers(plugin)
}, 120_000)
afterAll(() => {
  for (const one of [server, local.server]) {
    one.close()
    one.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

it('shows the size of a recording of many hours, and goes on with it after a break', async () => {
  const saveFolder = join(root, 'videos')
  mkdirSync(saveFolder)
  const start = () => {
    const database = openDatabase(join(root, 'long.db'))
    const events: DownloadEvent[] = []
    const backend = new Backend({
      ...testOptions,
      programs: () => Promise.resolve(local.programs),
      settings: new SettingsStore(database, saveFolder),
      unfinished: new UnfinishedStore(database),
      logFolder: join(root, 'logs'),
      send: (event) => events.push(event),
    })
    const last = () => events.findLast(({ type }) => type !== 'progress')
    return { backend, events, last, close: () => database.close() }
  }
  const text = 'https://www.twitch.tv/videos/900000001'
  const videoId = 'twitch:900000001'
  const quality = { kind: 'compatible' } as const

  const first = start()
  const reply = await first.backend['video:details']({ text })
  const estimatedBytes = (10 * 1000 * SECONDS) / 8
  expect(reply).toMatchObject({ video: { id: videoId, qualities: [{ estimatedBytes }] } })
  stallsAfter = PIECES / 2
  expect(await first.backend['download:start']({ videoId, quality })).toMatchObject({ ok: true })
  await expect.poll(() => asked.length, { timeout: 60_000 }).toBeGreaterThan(stallsAfter)
  // As when the app is closed, or the PC goes to sleep.
  await first.backend.stopEverything()
  first.close()
  server.closeAllConnections()

  stallsAfter = Infinity
  asked.length = 0
  const second = start()
  expect(await second.backend['unfinished:get']()).toMatchObject([{ videoId }])
  await second.backend['video:details']({ text })
  await second.backend['download:start']({ videoId, quality })
  await expect.poll(second.last, { timeout: 60_000 }).toMatchObject({ type: 'finished' })
  // The file has its whole length, or it would not count as saved.
  expect(readdirSync(saveFolder)).toEqual(['Kites all day [900000001].mp4'])
  expect(asked.length).toBeLessThan(PIECES / 2 + 5)
  await second.backend.stopEverything()
  second.close()
}, 150_000)
