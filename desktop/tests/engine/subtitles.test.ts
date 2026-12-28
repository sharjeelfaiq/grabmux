import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { DownloadEvent, Settings } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import type { SubtitleChoice } from '../../../shared/src/facts/text/subtitles'
import { testOptions } from './backend-options'
import { ffprobe, serveLocalVideo, type LocalVideo } from './local-video'

const best = { kind: 'best' } as const
const WAIT = { timeout: 90_000, interval: 50 }
let root: string
let local: LocalVideo
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-subtitles-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const base = new URL((info['formats'] as { url: string }[])[0]!.url).origin
    const file = (path: string, name: string) => [
      { ext: path.split(/[.?]/)[1], url: `${base}/${path}`, name },
    ]
    info['subtitles'] = {
      en: file('en.srt', 'English'),
      de: file('de.vtt', 'German'),
      // The server does not have this one.
      fr: file('fr.srt', 'French'),
      ja: file('broken.srt', 'Japanese'),
    }
    info['automatic_captions'] = {
      'en-orig': file('auto.srt', 'English (Original)'),
      hi: file('hi.srt?lang=en&tlang=hi', 'Hindi'),
      ta: file('toomany.srt?lang=en&tlang=ta', 'Tamil'),
    }
  })
  const time = '00:00:00,500 --> 00:00:02,000'
  writeFileSync(join(server, 'en.srt'), `1\n${time}\nHello\n`)
  writeFileSync(join(server, 'hi.srt'), `1\n${time}\nnamaste\n`)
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

async function createBackend(name: string, wishes: Partial<Settings> = {}) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const settings = new SettingsStore(database, saveFolder)
  settings.set(wishes)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings,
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
        translations: [
          { id: 'hi', name: 'Hindi', isAutomatic: true, isTranslated: true },
          { id: 'ta', name: 'Tamil', isAutomatic: true, isTranslated: true },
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

  it.each([
    ['vtt', /^WEBVTT\s+00:00\.500 --> 00:02\.000\s+Hello/],
    ['ass', /^\[Script Info\][^]*Dialogue: 0,0:00:00\.50,0:00:02\.00,Default,,0,0,0,,Hello/],
    ['lrc', /\[00:00\.50\]Hello/],
  ] as const)('saves them as %s', async (format, text) => {
    const wanted = { languages: ['en'], embed: false, format }
    const { event, files, read } = await save(format, best, wanted)
    expect(event.subtitles).toEqual({ saved: ['English'], missing: [], place: 'beside' })
    expect(files).toContain(`Local clip [localvid_01].en.${format}`)
    expect(read(`Local clip [localvid_01].en.${format}`)).toMatch(text)
  })

  it('saves a translation, and says that the site was asked too often', async () => {
    const languages = ['hi', 'ta']
    const { event, files, read } = await save('translated', best, { languages, embed: false })
    expect(event.subtitles).toEqual({
      saved: ['Hindi (machine translation)'],
      missing: ['Tamil (machine translation) (asked too often, try later)'],
      place: 'beside',
    })
    expect(files).toHaveLength(2)
    expect(read('Local clip [localvid_01].hi-translated.srt')).toContain('namaste')
  })

  it('puts them inside whatever type was chosen for files', async () => {
    const wanted: SubtitleChoice = { languages: ['en'], embed: true, format: 'lrc' }
    const { event } = await save('inside lrc', best, wanted)
    expect(streamsOf(event.file)).toEqual(['vp9', 'opus', 'subrip eng English'])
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

  it('takes the languages from Settings for a video that was not read yet', async () => {
    const { backend, saveFolder } = await createBackend('usual', {
      subtitleLanguages: ['de', 'hi'],
      subtitleFormat: 'vtt',
    })
    await backend['queue:add-links']({ links: ['https://youtu.be/localvid_01'] })
    await backend['queue:start']()
    const missing = ['Hindi (this video has none)']
    await vi.waitFor(async () => {
      const { items } = await backend['queue:get']()
      expect(items).toMatchObject([{ state: 'done', missingSubtitles: missing }])
    }, WAIT)
    expect(readdirSync(saveFolder)).toContain('Local clip [localvid_01].de.vtt')
    expect(readdirSync(saveFolder)).toHaveLength(2)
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

  const alone = { kind: 'files', hasSubtitles: true } as const
  const NAME = 'Local clip [localvid_01]'

  it('saves only the words as a text beside the video', async () => {
    const wanted = { languages: ['en', 'de'], embed: false, format: 'txt' as const }
    const { event, files, read } = await save('text', best, wanted)
    expect(event.subtitles).toMatchObject({ saved: ['English', 'German'], place: 'beside' })
    expect(files).toEqual([`${NAME}.de.txt`, `${NAME}.en.txt`, `${NAME}.mkv`])
    expect(read(`${NAME}.de.txt`)).toBe('Gr\u00fc\u00dfe\n')
  })

  it('saves several languages without the video, also automatic captions', async () => {
    const wanted = { languages: ['en', 'de', 'en-orig'], embed: false, format: 'vtt' as const }
    const { event, files, read } = await save('alone', alone, wanted)
    expect(files).toEqual(['de', 'en-auto', 'en'].map((one) => `${NAME}.${one}.vtt`))
    expect(read(`${NAME}.en-auto.vtt`)).toContain('hello there')
    expect(event).toMatchObject({
      files: 3,
      subtitles: {
        ...{ saved: ['English', 'German', 'English (automatic)'], missing: [], place: 'alone' },
      },
    })
  })

  it('names a language that the site does not give out, and saves the others', async () => {
    const wanted = { languages: ['fr', 'en'], embed: false, format: 'txt' as const }
    const { event, files } = await save('one-missing', alone, wanted)
    expect(files).toEqual([`${NAME}.en.txt`])
    expect(event.subtitles).toEqual({ saved: ['English'], missing: ['French'], place: 'alone' })
  })

  it('explains in the queue that a video has none of the languages', async () => {
    const { backend, saveFolder } = await createBackend('none-alone')
    const subtitles = { languages: ['ta'], embed: false, isUsual: true as const }
    const links = ['https://youtu.be/localvid_01']
    await backend['queue:add-links']({ links })
    const { items } = await backend['queue:get']()
    await backend['queue:change']({ id: items[0]!.id, quality: alone, subtitles })
    await backend['queue:start']()
    await vi.waitFor(async () => {
      const { items } = await backend['queue:get']()
      expect(items).toMatchObject([{ state: 'failed', failure: 'no-files' }])
    }, WAIT)
    expect(readdirSync(saveFolder)).toEqual([])
    // There is nothing to go on with.
    expect(await backend['unfinished:get']()).toEqual([])
  })

  it('reads the text, and leaves nothing behind', async () => {
    const { backend, saveFolder } = await createBackend('read-text')
    const videoId = 'localvid_01'
    const wanted = { videoId, language: 'en', words: '' }
    expect(await backend['text:copy'](wanted)).toBe('failed')
    const read = await backend['text:get']({ videoId })
    if (read.status !== 'ok') throw new Error(JSON.stringify(read))
    const { tracks, track, paragraphs } = read.text
    expect(tracks).toHaveLength(5)
    expect(track.id).toBe('en')
    expect(paragraphs).toEqual([{ seconds: 0.5, text: 'Hello' }])
    expect(await backend['text:get']({ videoId, language: 'de' })).toMatchObject({
      text: { paragraphs: [{ text: 'Gr\u00fc\u00dfe' }] },
    })
    expect(await backend['text:get']({ videoId, language: 'xx' })).toEqual({ status: 'none' })
    expect(await backend['text:get']({ videoId, language: 'fr' })).toMatchObject({
      status: 'failed',
      message: expect.stringContaining('Try again later'),
      others: { track: { id: 'fr' } },
    })
    const first = backend['text:get']({ videoId, language: 'en-orig' })
    const second = backend['text:get']({ videoId, language: 'en' })
    expect(await first).toEqual({ status: 'stopped' })
    expect(await second).toMatchObject({ status: 'ok' })
    const stopped = backend['text:get']({ videoId, language: 'en-orig' })
    await backend['text:stop']()
    expect(await stopped).toEqual({ status: 'stopped' })
    expect(readdirSync(saveFolder)).toEqual([])
  })
})
