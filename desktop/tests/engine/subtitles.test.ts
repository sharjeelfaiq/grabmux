import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import { UnfinishedStore } from '../../src/main/database/unfinished'
import { QueueStore } from '../../src/main/queue/queue-store'
import type { DownloadEvent } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/quality'
import type { SubtitleChoice } from '../../../shared/src/subtitles'
import { testOptions } from './backend-options'
import { ffprobe, serveLocalVideo, type LocalVideo } from './local-video'

const best = { kind: 'best' } as const
const WAIT = { timeout: 30_000, interval: 50 }
let root: string
let local: LocalVideo
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-subtitles-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const base = new URL((info['formats'] as { url: string }[])[0]!.url).origin
    const file = (path: string, name: string) => [
      { ext: path.split('.')[1], url: `${base}/${path}`, name },
    ]
    info['subtitles'] = {
      en: file('en.srt', 'English'),
      de: file('de.vtt', 'German'),
      // The server does not have this one.
      fr: file('fr.srt', 'French'),
      ja: file('broken.srt', 'Japanese'),
    }
    info['automatic_captions'] = { 'en-orig': file('auto.srt', 'English (Original)') }
  })
  const time = '00:00:00,500 --> 00:00:02,000'
  writeFileSync(join(server, 'en.srt'), `1\n${time}\nHello\n`)
  writeFileSync(join(server, 'auto.srt'), `1\n${time}\nhello there\n`)
  writeFileSync(
    join(server, 'de.vtt'),
    'WEBVTT\n\n00:00:00.500 --> 00:00:02.000\nGr\u00fc\u00dfe\n',
  )
  writeFileSync(join(server, 'broken.srt'), 'This is not a list of subtitles.')
})
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function createBackend(name: string) {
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
  const details = await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  return { backend, events, saveFolder, details }
}

async function save(name: string, quality: QualityChoice, subtitles?: SubtitleChoice) {
  const { backend, events, saveFolder } = await createBackend(name)
  const reply = await backend['download:start']({ videoId: 'localvid_01', quality, subtitles })
  if (!reply.ok) throw new Error(reply.message)
  // Not expect.poll, which cannot be used in tests that run side by side.
  const event = await vi.waitFor(() => {
    const last = events.findLast((event) => event.type !== 'progress')
    if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
    return last
  }, WAIT)
  const read = (file: string) => readFileSync(join(saveFolder, file), 'utf8')
  return { event, files: readdirSync(saveFolder).sort(), read }
}

/** The kind, codec, language and name of each stream. */
function streamsOf(file: string) {
  const args = ['-v', 'error', '-show_streams', '-of', 'json', file]
  const { streams } = JSON.parse(execFileSync(ffprobe, args).toString()) as {
    streams: { codec_type: string; codec_name: string; tags?: Record<string, string> }[]
  }
  return streams.map(({ codec_type, codec_name, tags = {} }) =>
    codec_type === 'subtitle'
      ? [codec_name, tags['language'], tags['title'] ?? tags['handler_name']].join(' ')
      : codec_name,
  )
}

describe.concurrent('subtitles', () => {
  it('lists the languages of the video', async () => {
    const { details } = await createBackend('list')
    expect(details).toMatchObject({
      video: {
        subtitles: [
          { id: 'en', name: 'English', isAutomatic: false },
          { id: 'fr', name: 'French', isAutomatic: false },
          { id: 'de', name: 'German', isAutomatic: false },
          { id: 'ja', name: 'Japanese', isAutomatic: false },
          { id: 'en-orig', name: 'English', isAutomatic: true },
        ],
      },
    })
  })

  it('saves several languages beside the video', async () => {
    const languages = ['en', 'de', 'en-orig']
    const { event, files, read } = await save('beside', best, { languages, embed: false })
    expect(event.subtitles).toEqual({
      saved: ['English', 'German', 'English (automatic)'],
      missing: [],
      place: 'beside',
    })
    expect(files).toEqual([
      'Local clip [localvid_01].de.srt',
      'Local clip [localvid_01].en-auto.srt',
      'Local clip [localvid_01].en.srt',
      'Local clip [localvid_01].mkv',
    ])
    expect(read('Local clip [localvid_01].de.srt')).toContain(
      '00:00:00,500 --> 00:00:02,000\nGr\u00fc\u00dfe',
    )
    expect(streamsOf(event.file)).toEqual(['vp9', 'opus'])
  })

  it('puts them inside an MKV', async () => {
    const { event, files } = await save('mkv', best, { languages: ['en', 'de'], embed: true })
    expect(event.subtitles).toEqual({ saved: ['English', 'German'], missing: [], place: 'inside' })
    expect(files).toEqual(['Local clip [localvid_01].mkv'])
    expect(streamsOf(event.file)).toEqual([
      'vp9',
      'opus',
      'subrip eng English',
      'subrip deu German',
    ])
  })

  it('puts them inside an MP4', async () => {
    const quality = { kind: 'compatible' } as const
    const { event, files } = await save('mp4', quality, { languages: ['en-orig'], embed: true })
    expect(files).toEqual(['Local clip [localvid_01].mp4'])
    expect(streamsOf(event.file)).toEqual(['h264', 'aac', 'mov_text eng English (automatic)'])
  })

  it('saves the video and the other languages when one fails', async () => {
    // The last one was offered when it was chosen, and is gone now.
    const languages = ['fr', 'en', 'xx']
    const { event, files } = await save('one fails', best, { languages, embed: true })
    expect(event.subtitles).toEqual({
      saved: ['English'],
      missing: ['French', 'xx'],
      place: 'inside',
    })
    expect(files).toEqual(['Local clip [localvid_01].mkv'])
  })

  it('saves the video when every language fails', async () => {
    const { event, files } = await save('all fail', best, { languages: ['fr'], embed: false })
    expect(event.subtitles).toEqual({ saved: [], missing: ['French'], place: 'beside' })
    expect(files).toEqual(['Local clip [localvid_01].mkv'])
  })

  it('saves them beside the video when they cannot be put inside', async () => {
    const { event, files } = await save('not inside', best, { languages: ['ja'], embed: true })
    expect(event.subtitles).toMatchObject({ saved: ['Japanese'], place: 'beside-instead' })
    expect(files).toEqual(['Local clip [localvid_01].ja.srt', 'Local clip [localvid_01].mkv'])
    expect(streamsOf(event.file)).toEqual(['vp9', 'opus'])
  })

  it('keeps them out of a file with only sound', async () => {
    const quality = { kind: 'audio' } as const
    const { event, files } = await save('sound', quality, { languages: ['en'], embed: true })
    expect(event.subtitles).toEqual({ saved: ['English'], missing: [], place: 'beside' })
    expect(files).toEqual(['Local clip [localvid_01].en.srt', 'Local clip [localvid_01].webm'])
  })

  it('saves none unless the user chose some', async () => {
    const { event, files } = await save('none', best)
    expect(event.subtitles).toBeUndefined()
    expect(files).toEqual(['Local clip [localvid_01].mkv'])
  })

  it('reports a failure in the queue', async () => {
    const { backend, saveFolder } = await createBackend('queue')
    const subtitles = { languages: ['en', 'fr'], embed: false }
    await backend['queue:add']({ videoId: 'localvid_01', quality: best, subtitles })
    const items = async () => (await backend['queue:get']()).items
    expect(await items()).toMatchObject([{ subtitles, missingSubtitles: [] }])
    await backend['queue:start']()
    await vi.waitFor(
      async () =>
        expect(await items()).toMatchObject([{ state: 'done', missingSubtitles: ['French'] }]),
      WAIT,
    )
    expect(readdirSync(saveFolder)).toHaveLength(2)
  })
})
