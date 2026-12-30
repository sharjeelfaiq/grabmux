import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

const SECONDS = 40
let root: string
let media: string
const servers: LocalVideo[] = []
const backends: Backend[] = []

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-part-faults-'))
  media = join(root, 'media.mp4')
  makeMedia(media, [
    ...['-f', 'lavfi', '-i', `testsrc=size=320x180:rate=15:duration=${SECONDS}`],
    ...['-f', 'lavfi', '-i', `sine=frequency=440:duration=${SECONDS}`],
    ...['-c:v', 'libopenh264', '-g', '30', '-c:a', 'aac'],
  ])
})
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  for (const { server } of servers) {
    server.close()
    server.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** Saves the seconds from 13 on, usually to 33, from a server of its own, in one file or in pieces of four seconds. */
async function save(
  name: string,
  kind: 'whole' | 'pieces',
  faults: LocalVideo['faults'],
  end: number | null = 33,
) {
  const folder = join(root, name)
  const local = await serveLocalVideo(folder, (info) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    const file = kind === 'whole' ? 'media.mp4' : 'all.m3u8'
    const protocol = kind === 'whole' ? 'http' : 'm3u8_native'
    const picture = { vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180 }
    info['duration'] = SECONDS
    info['formats'] = [
      { format_id: '1', url: new URL(file, url).href, ext: 'mp4', protocol, ...picture },
    ]
  })
  servers.push(local)
  const pieces = ['-hls_time', '4', '-hls_list_size', '0']
  const names = ['-hls_segment_filename', join(folder, 'all%d.ts')]
  makeMedia(join(folder, 'media.mp4'), ['-i', media, '-c', 'copy'])
  makeMedia(join(folder, 'all.m3u8'), ['-i', media, '-c', 'copy', ...pieces, ...names])
  local.faults = faults
  const plugins = { cache: join(root, `cache-${name}`), plugins: join(root, `plugins-${name}`) }
  local.programs.ytDlp.keep = await keepPlayers(plugins)

  const saveFolder = join(root, `saved-${name}`)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    logFolder: join(root, `logs-${name}`),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const part = { start: 13, end }
  const quality = { kind: 'best', container: 'mp4', part } as const
  await backend['download:start']({ videoId: 'localvid_01', quality })
  await vi.waitFor(
    () => {
      const last = events.at(-1)
      const ends = end === null ? /failed|finished/ : /finished/
      if (!ends.test(last?.type ?? '')) throw new Error(JSON.stringify([last, local.requests]))
    },
    { timeout: 100_000, interval: 100 },
  )
  if (events.at(-1)?.type === 'failed') return undefined
  const file = join(saveFolder, readdirSync(saveFolder)[0]!)
  const show = ['-select_streams', 'a:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0']
  const times = `${execFileSync(ffprobe, ['-v', 'error', ...show, file])}`
    .split(/\s+/)
    .map((line) => Number.parseFloat(line))
    .filter((time) => !Number.isNaN(time))
  return {
    seconds: times.at(-1)! - times[0]!,
    longestGap: Math.max(...times.slice(1).map((time, i) => time - times[i]!)),
    asked: local.requests.filter((one) => one in faults).length,
  }
}

describe.concurrent('is saved without a hole', () => {
  it.each([
    ['silent', 'whole', { 'media.mp4': ['goes silent', 'goes silent'] }],
    ['silent-piece', 'pieces', { 'all5.ts': ['goes silent'] }],
    ['broken-piece', 'pieces', { 'all5.ts': ['breaks off'] }],
  ] as const)(
    'a part, after a fault of the connection (%s)',
    { timeout: 120_000 },
    async (name, kind, faults) => {
      const saved = await save(
        name,
        kind,
        structuredClone(faults) as unknown as LocalVideo['faults'],
      )
      if (!saved) throw new Error('It was not saved')
      expect(saved.asked).toBeGreaterThan(1)
      expect(saved.longestGap).toBeLessThan(0.1)
      expect(saved.seconds).toBeGreaterThan(19)
    },
  )
})

it('is refused when the end of the video is missing in it', { timeout: 120_000 }, async () => {
  // The last piece never arrives. FFmpeg ends as if nothing had happened.
  const faults = { 'all9.ts': Array.from({ length: 60 }, () => 'breaks off' as const) }
  expect(await save('no-end', 'pieces', faults, null)).toBeUndefined()
})
