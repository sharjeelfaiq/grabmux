import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { USUAL_NAMING } from '@shared/facts/files/naming'
import type { QualityChoice } from '@shared/facts/video/quality'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { writeDetails } from '@shared/backend/files/file-details'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import {
  AUDIO_INPUT,
  ffmpeg,
  ffprobe,
  makeMedia,
  serveLocalVideo,
  type LocalVideo,
} from './local-video'

const video = { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 }
const LINK = 'https://www.youtube.com/watch?v=localvid_01'
const fileDetails = {
  title: 'Local: "clip" = 100% ویڈیو; #1',
  channel: 'Kanal für Tests',
  publishedOn: '2026-12-25',
  link: LINK,
}
const TAGS = {
  title: fileDetails.title,
  artist: fileDetails.channel,
  date: fileDetails.publishedOn,
  comment: LINK,
}
const chapters = [
  { title: 'پہلا حصہ = 1; #a\\b', startSeconds: 0, endSeconds: 1.25 },
  { title: 'Zweites\nKapitel', startSeconds: 1.25, endSeconds: 3 },
]
const CHAPTERS = [
  [chapters[0]!.title, 0, 1.25],
  ['Zweites Kapitel', 1.25, 3],
]
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-details-'))
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    info.http_headers = { Cookie: 'secret-cookie' }
    info.description = 'secret-description'
    const base = new URL((info['formats'] as { url: string }[])[0]!.url).origin
    info['subtitles'] = { en: [{ ext: 'srt', url: `${base}/en.srt`, name: 'English' }] }
  })
  writeFileSync(join(root, 'server', 'en.srt'), '1\n00:00:00,500 --> 00:00:02,000\nHello\n')
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function request(name: string, quality: QualityChoice, change?: Partial<DownloadRequest>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const settings = downloadSettings(quality, [180])
  const { programs, infoJson } = local
  return { programs, infoJson, video, saveFolder, settings, fileDetails, ...change }
}

async function save(wanted: DownloadRequest) {
  const result = await downloadVideo(wanted).result
  if (result.status !== 'saved') throw new Error(JSON.stringify(result))
  return result
}

function chaptersIn(file: string) {
  const args = ['-v', 'error', '-show_chapters', '-of', 'json', file]
  const read = JSON.parse(execFileSync(ffprobe, args).toString()) as {
    chapters: { start_time: string; end_time: string; tags: { title: string } }[]
  }
  return read.chapters.map(({ tags, start_time, end_time }) => {
    // A sound can end some milliseconds later than the video.
    const [start, end] = [start_time, end_time].map((time) => Math.round(Number(time) * 20) / 20)
    return [tags.title, start, end]
  })
}

/** Everything that is written in a file beside picture and sound, with names in small letters. */
function tagsOf(file: string): Record<string, string> {
  const args = ['-v', 'error', '-show_entries', 'format_tags:stream_tags', '-of', 'json', file]
  const { format = {}, streams = [] } = JSON.parse(execFileSync(ffprobe, args).toString()) as {
    format?: { tags?: object }
    streams?: { tags?: object }[]
  }
  const all = [...streams, format].flatMap(({ tags = {} }) => Object.entries(tags))
  return Object.fromEntries(all.map(([name, text]) => [name.toLowerCase(), String(text)]))
}

const streamsOf = (file: string) =>
  execFileSync(ffmpeg, [
    '-v',
    'error',
    '-i',
    file,
    ...['-map', '0:V?', '-map', '0:a'],
    '-c',
    'copy',
    '-f',
    'streamhash',
    '-',
  ])
    .toString()
    .trim()

describe.concurrent('the details in a saved file', () => {
  it('come with a name, folders and a date of the choice of the user', async () => {
    const { file, subtitles } = await save(
      request(
        'named',
        { kind: 'compatible' },
        {
          video: { ...video, channel: 'Kanal', publishedOn: '2020-02-29' },
          naming: {
            ...USUAL_NAMING,
            fileName: 'date',
            idInName: false,
            fileDate: 'published',
            siteFolders: true,
            channelFolders: true,
          },
          subtitles: { tracks: [{ id: 'en', name: 'English', isAutomatic: false }], embed: false },
        },
      ),
    )
    const folder = join(root, 'named', 'YouTube', 'Kanal')
    expect(file).toBe(join(folder, '2020-02-29 Local clip.mp4'))
    expect(statSync(file).mtime).toEqual(new Date(2020, 1, 29, 12))
    expect(subtitles).toMatchObject({ saved: ['English'], place: 'beside' })
    expect(readdirSync(folder)).toHaveLength(2)
    expect(readdirSync(join(root, 'named'))).toEqual(['YouTube'])
  })

  it.each([
    [{ kind: 'best', container: 'mp4' }, 'mp4'],
    [{ kind: 'best', container: 'mkv' }, 'mkv'],
    [{ kind: 'compatible' }, 'mp4'],
    [{ kind: 'audio' }, 'webm'],
    [{ kind: 'audio', format: 'm4a' }, 'm4a'],
    [{ kind: 'audio', format: 'mp3', level: 'small' }, 'mp3'],
  ] as const)('can be read back for %j, and change nothing else', async (quality, ending) => {
    const name = JSON.stringify(quality).replace(/\W+/g, ' ')
    const wanted = request(name, quality, { chapters })
    const plain = await save({ ...wanted, fileDetails: undefined, chapters: undefined })
    const { file, notes } = await save(wanted)
    expect(notes).toEqual([])
    expect(file).toMatch(new RegExp(`\\.${ending}$`))
    const tags = tagsOf(file)
    expect(tags).toMatchObject(TAGS)
    if (ending === 'mkv' || ending === 'webm') {
      expect(tags).toMatchObject({ publisher: TAGS.artist, date_released: TAGS.date })
    }
    expect(tagsOf(plain.file)).not.toHaveProperty('artist')
    expect(chaptersIn(file)).toEqual(CHAPTERS)
    expect(chaptersIn(plain.file)).toEqual([])
    expect(streamsOf(file)).toBe(streamsOf(plain.file))
    expect(JSON.stringify(tags)).not.toMatch(/secret|127\.0\.0\.1/)
    expect(readdirSync(wanted.saveFolder)).toHaveLength(2)
  })

  it.each([
    { kind: 'audio' },
    { kind: 'audio', format: 'm4a' },
    { kind: 'audio', format: 'mp3', level: 'small' },
    { kind: 'audio', format: 'flac' },
    { kind: 'audio', format: 'opus' },
    { kind: 'audio', format: 'wav' },
  ] as const)('name the album and the number of a song for %j', async (quality) => {
    const name = `song ${JSON.stringify(quality).replace(/\W+/g, ' ')}`
    const song = { ...fileDetails, publishedOn: '1987', album: 'Hills & "Seas"', track: 3 }
    const { file, notes } = await save(request(name, quality, { fileDetails: song }))
    expect(notes).toEqual([])
    const tags = tagsOf(file)
    const track = tags['track'] ?? tags['part_number'] ?? tags['tracknumber']
    const expected = { artist: 'Kanal für Tests', album: 'Hills & "Seas"', date: '1987' }
    expect({ ...tags, track }).toMatchObject({ ...expected, track: '3' })
  })

  it.each([
    ['flac', 'flac'],
    ['opus', 'libopus'],
  ])('can be written into %s', async (ending, codec) => {
    const workFolder = join(root, `work ${ending}`)
    mkdirSync(workFolder)
    const merged = makeMedia(join(workFolder, `video.${ending}`), [...AUDIO_INPUT, '-c:a', codec])
    const before = streamsOf(merged)
    const made: MergedVideo = {
      request: request(`save ${ending}`, { kind: 'audio' }),
      workFolder,
      merged,
      parts: [],
      isStopped: () => false,
      onStart: () => undefined,
    }
    expect(await writeDetails(made, fileDetails)).toBe(true)
    expect(tagsOf(merged)).toMatchObject(TAGS)
    expect(streamsOf(merged)).toBe(before)
    expect(readdirSync(workFolder)).toEqual([`video.${ending}`])
  })

  it.each(['mp4', 'mkv'] as const)(
    'has chapters beside subtitles and a cover in an %s',
    async (container) => {
      const picture = makeMedia(join(root, `${container}.jpg`), [
        ...['-f', 'lavfi', '-i', 'testsrc=size=640x360', '-frames:v', '1'],
      ])
      const bytes = readFileSync(picture)
      const wanted = request(
        `all ${container}`,
        { kind: 'best', container },
        {
          chapters,
          cover: { isSquare: false, get: () => Promise.resolve({ type: 'jpeg', bytes }) },
          subtitles: { tracks: [{ id: 'en', name: 'English', isAutomatic: false }], embed: true },
        },
      )
      const { file, notes, subtitles } = await save(wanted)
      expect(notes).toEqual([])
      expect(subtitles).toMatchObject({ saved: ['English'], place: 'inside' })
      expect(chaptersIn(file)).toEqual(CHAPTERS)
      expect(tagsOf(file)).toMatchObject(TAGS)
      const args = ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file]
      const kinds = execFileSync(ffprobe, args).toString().trim().split(/\s+/)
      // An MP4 keeps its chapters as one more list, which is no video, sound or subtitle.
      const media = kinds.filter((kind) => kind !== 'data').sort()
      expect(media).toEqual(['audio', 'subtitle', 'video', 'video'])
    },
  )

  it('can be the chapters alone', async () => {
    const { file, notes } = await save(
      request('only chapters', { kind: 'compatible' }, { fileDetails: undefined, chapters }),
    )
    expect(notes).toEqual([])
    expect(chaptersIn(file)).toEqual(CHAPTERS)
    expect(tagsOf(file)).not.toHaveProperty('artist')
  })

  it('does not write what the site did not tell', async () => {
    const unknown = { ...fileDetails, channel: null, publishedOn: null }
    const { file } = await save(
      request('unknown', { kind: 'compatible' }, { fileDetails: unknown }),
    )
    const tags = tagsOf(file)
    expect(tags.title).toBe(fileDetails.title)
    expect(Object.keys(tags)).not.toEqual(expect.arrayContaining(['artist']))
    expect(Object.keys(tags)).not.toEqual(expect.arrayContaining(['date']))
  })

  it('can be stopped while they are written, and goes on without a new download', async () => {
    const wanted = request('stopped', { kind: 'compatible' })
    const stopAt = (line: string) => {
      if (line.startsWith('>') && line.includes('with-details.mp4')) void run.stop()
    }
    const log = { write: stopAt } as DownloadRequest['log']
    const run = downloadVideo({ ...wanted, log })
    const stopped = await run.result
    if (stopped.status !== 'stopped') throw new Error(JSON.stringify(stopped))
    expect(readdirSync(stopped.workFolder)).toContain('video.mp4')
    expect(readdirSync(stopped.workFolder)).not.toContain('with-details.mp4')

    const { file, notes } = await save({ ...wanted, workFolder: stopped.workFolder })
    expect(notes).toEqual([])
    expect(tagsOf(file)).toMatchObject(TAGS)
  })

  it('saves the video without them when they cannot be written', async () => {
    // No program accepts this character in an argument.
    const impossible = { ...fileDetails, title: 'a\0b' }
    const wanted = request(
      'impossible',
      { kind: 'compatible' },
      { fileDetails: impossible, chapters },
    )
    const { file, notes } = await save(wanted)
    expect(notes).toEqual(['no-details', 'no-chapters'])
    expect(readdirSync(wanted.saveFolder)).toHaveLength(1)
    expect(streamsOf(file)).toContain('#media_type 0: video')
  })
})
