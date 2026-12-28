import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { DownloadEvent } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { testOptions } from './backend-options'
import { ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

let root: string
let local: LocalVideo
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-picture-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    // What the site says about their sizes. The last one is wrong.
    const sizes: Record<string, number> = { 243: 30e6, 134: 10e6, 251: 1e6, 140: 1e6 }
    const formats = info['formats'] as { format_id: string; url: string }[]
    const large = { ...formats[2]!, format_id: '18', url: url.replace('aac.m4a', 'large.mp4') }
    info['formats'] = [
      ...formats.map((one) => ({ ...one, filesize: sizes[one.format_id] })),
      { ...large, width: 640, height: 360, filesize: 40e6 },
      { ...large, format_id: '17', width: 160, height: 90, filesize: 1e5 },
    ]
    info['subtitles'] = { en: [{ ext: 'srt', url: `${new URL(url).origin}/en.srt` }] }
  })
  const noise = [
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=640x360:rate=15:duration=3',
    '-vf',
    'noise=alls=80:allf=t',
  ]
  makeMedia(join(server, 'large.mp4'), [...noise, '-c:v', 'libopenh264', '-b:v', '8M'])
  writeFileSync(join(server, 'en.srt'), '1\n00:00:00,500 --> 00:00:02,000\nHello\n')
})
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** Saves the video with everything that is written into a file, and answers with what is in it. */
async function save(name: string, quality: QualityChoice, embed = true) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const subtitles = embed ? { subtitles: { languages: ['en'], embed } } : {}
  const reply = await backend['download:start']({ videoId: 'localvid_01', quality, ...subtitles })
  if (!reply.ok) throw new Error(reply.message)
  const event = await vi.waitFor(
    () => {
      const last = events.findLast((event) => event.type !== 'progress')
      if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
      return last
    },
    { timeout: 90_000, interval: 50 },
  )
  const [file = ''] = readdirSync(saveFolder)
  const args = ['-v', 'error', '-show_streams', '-show_format', '-of', 'json']
  const { streams, format } = JSON.parse(
    execFileSync(ffprobe, [...args, join(saveFolder, file)]).toString(),
  ) as { streams: { codec_name: string }[]; format: { tags?: Record<string, string> } }
  const tags = Object.entries(format.tags ?? {}).map(([key, value]) => [key.toLowerCase(), value])
  return {
    ending: file.split('.').at(-1),
    codecs: streams.map(({ codec_name }) => codec_name),
    title: (Object.fromEntries(tags) as Record<string, string>)['title'],
    notes: event.notes,
  }
}

describe.concurrent('the picture and the file type', () => {
  it.each([
    ['webm', 'vp9', ['vp9', 'opus', 'webvtt']],
    ['mov', 'h264', ['h264', 'aac', 'mov_text']],
  ] as const)('saves %s with subtitles, without converting', async (container, codec, codecs) => {
    const saved = await save(container, { kind: 'best', container, picture: { codec } })
    expect(saved).toEqual({ ending: container, codecs, title: 'Local: clip', notes: [] })
  })

  it.each(['h264', 'vp9'] as const)('saves the wanted type %s as MKV', async (codec) => {
    const choice = { kind: 'best', container: 'mkv', picture: { codec } } as const
    const { ending, codecs } = await save(`mkv-${codec}`, choice, false)
    expect(ending).toBe('mkv')
    expect(codecs[0]).toBe(codec)
  })

  it('saves exactly the chosen version', async () => {
    const choice = { kind: 'resolution', resolution: 180, picture: { version: '134' } } as const
    expect((await save('exact', { ...choice, container: 'mp4' }, false)).codecs[0]).toBe('h264')
  })

  it('takes another file type if the wanted one cannot hold the picture', async () => {
    const choice = { kind: 'best', container: 'webm', picture: { codec: 'h264' } } as const
    expect(await save('fallback', choice, false)).toMatchObject({
      ending: 'mkv',
      notes: ['other-picture'],
    })
  })
  it.each([
    [36, 'vp9'],
    [16, 'h264'],
  ])('keeps the video under %i MB', async (maxMb, codec) => {
    const saved = await save(`up-to-${maxMb}`, { kind: 'best', container: 'mp4', maxMb }, false)
    expect(saved.codecs[0]).toBe(codec)
    expect(saved.notes).toEqual([])
  })

  it('says when the file came out larger than the site had said', async () => {
    const choice = { kind: 'best', container: 'mkv', maxMb: 2 } as const
    expect((await save('over', choice, false)).notes).toEqual(['over-limit'])
  })
})
