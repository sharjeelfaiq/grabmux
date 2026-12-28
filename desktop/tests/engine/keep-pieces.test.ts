import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { fetchStreams } from '@shared/backend/downloads/fetch-streams'
import { trimUnfinished } from '@shared/backend/downloads/work-folder'
import { serveLocalVideo, type LocalVideo } from './local-video'

const PIECES = 1500
/** Every piece is different, so that a missing one, or one that is there twice, is seen. */
const PACKETS = Array.from({ length: PIECES }, (_, index) =>
  Buffer.alloc(188 * (5 + (index % 40)), `piece ${index}, `),
)

let root: string
let server: Server
let local: LocalVideo
let infoJson: string
let asked = 0

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-pieces-'))
  server = createServer((request, response) => {
    const packet = PACKETS[Number(/^\/(\d+)\.ts$/.exec(request.url ?? '')?.[1])]
    if (packet) asked++
    const list = PACKETS.map((_, index) => `#EXTINF:2,\n${index}.ts\n`).join('')
    response.end(packet ?? `#EXTM3U\n#EXT-X-TARGETDURATION:2\n${list}#EXT-X-ENDLIST\n`)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/all.m3u8`
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    const codecs = { vcodec: 'avc1.4D401F', acodec: 'mp4a.40.2' }
    info.formats = [{ format_id: 'a', url, ext: 'mp4', protocol: 'm3u8_native', ...codecs }]
    infoJson = JSON.stringify(info)
  })
  const plugin = { cache: join(root, 'cache'), plugins: join(root, 'plugins') }
  local.programs.ytDlp.keep = await keepPlayers(plugin)
}, 60_000)
afterAll(() => {
  for (const one of [server, local.server]) {
    one.close()
    one.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

it('knows after every break which pieces are there', async () => {
  const workFolder = join(root, 'work')
  mkdirSync(workFolder)
  const settings = { args: ['-f', 'a'], expects: { video: true, audio: true } }
  const goOn = () =>
    fetchStreams({
      ...{
        programs: local.programs,
        video: { id: 'localvid_01' },
        infoJson,
        workFolder,
        pieces: 4,
      },
      settings: settings as never,
    })
  for (let round = 0; round < 8; round++) {
    const until = asked + 20 + round * 13
    const run = await goOn()
    await expect.poll(() => asked, { timeout: 90_000, interval: 1 }).toBeGreaterThan(until)
    await run.stop()
    await run.result
    expect(await trimUnfinished(workFolder)).toBe(true)
    const record = readFileSync(join(workFolder, 'video.mp4.ytdl'), 'utf8')
    const { downloader } = JSON.parse(record) as {
      downloader: { current_fragment: { index: number } }
    }
    const added = PACKETS.slice(0, downloader.current_fragment.index)
    expect(readFileSync(join(workFolder, 'video.mp4.part')).equals(Buffer.concat(added))).toBe(true)
  }
}, 120_000)
