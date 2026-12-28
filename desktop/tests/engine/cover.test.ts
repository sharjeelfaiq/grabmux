import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { QualityChoice } from '@shared/facts/video/quality'
import { addCover, type Cover } from '@shared/backend/files/cover'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import type { Picture } from '@shared/backend/files/fetch-picture'
import {
  AUDIO_INPUT,
  ffmpeg,
  ffprobe,
  makeMedia,
  serveLocalVideo,
  type LocalVideo,
} from './local-video'

const video = { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 }
const fileDetails = {
  title: 'Local: clip',
  channel: 'Tests',
  publishedOn: '2026-12-25',
  link: 'https://www.youtube.com/watch?v=localvid_01',
}
let root: string
let local: LocalVideo
const pictures = new Map<Picture['type'], Picture>()

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-cover-'))
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    const base = new URL((info['formats'] as { url: string }[])[0]!.url).origin
    info['subtitles'] = { en: [{ ext: 'srt', url: `${base}/en.srt`, name: 'English' }] }
  })
  // Longer than the video, as real ones can be.
  const line = '1\n00:00:00,500 --> 00:00:09,000\nHello\n'
  writeFileSync(join(root, 'server', 'en.srt'), line)
  for (const [type, ending] of [
    ['jpeg', 'jpg'],
    ['webp', 'webp'],
    ['png', 'png'],
  ] as const) {
    // Noise, because a real photo is large too.
    const input = 'nullsrc=size=1920x1080,geq=random(1)*255:128:128'
    const args = ['-f', 'lavfi', '-i', input, '-frames:v', '1', '-pix_fmt', 'yuv420p']
    const file = makeMedia(
      join(root, `picture.${ending}`),
      type === 'png' ? args.slice(0, 6) : args,
    )
    pictures.set(type, { type, bytes: readFileSync(file) })
  }
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const coverOf = (type: Picture['type'], isSquare = false): Cover => ({
  isSquare,
  get: () => Promise.resolve(pictures.get(type)!),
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

interface Stream {
  codec_type: string
  codec_name: string
  width?: number
  height?: number
  disposition: { attached_pic: number }
}
const streamsOf = (file: string) => {
  const args = ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]
  return JSON.parse(execFileSync(ffprobe, args).toString()) as {
    streams: Stream[]
    format: { tags?: Record<string, string> }
  }
}
const coversIn = (file: string) =>
  streamsOf(file)
    .streams.filter(({ disposition }) => disposition.attached_pic)
    .map(({ codec_name, width, height }) => [codec_name, width, height])

/** The data of the video and the sound, without the cover. */
const dataOf = (file: string) => {
  const what = ['-map', '0:V?', '-map', '0:a', '-c', 'copy', '-f', 'streamhash', '-']
  return execFileSync(ffmpeg, ['-v', 'error', '-i', file, ...what]).toString()
}

const WHOLE = [['mjpeg', 1280, 720]]

describe.concurrent('the cover of a saved file', () => {
  it.each([
    [{ kind: 'audio', format: 'm4a' }, 'webp'],
    [{ kind: 'audio', format: 'mp3', level: 'small' }, 'png'],
    [{ kind: 'compatible' }, 'jpeg'],
    [{ kind: 'best', container: 'mkv' }, 'webp'],
  ] as const)('is the picture of the video for %j, also from %s', async (quality, type) => {
    const wanted = request(JSON.stringify(quality).replace(/\W+/g, ' '), quality)
    const plain = await save(wanted)
    const { file, notes } = await save({ ...wanted, cover: coverOf(type) })
    expect(notes).toEqual([])
    expect(coversIn(file)).toEqual(WHOLE)
    expect(coversIn(plain.file)).toEqual([])
    expect(dataOf(file)).toBe(dataOf(plain.file))
    expect(streamsOf(file).format.tags).toMatchObject({ title: 'Local: clip' })
    expect(readdirSync(wanted.saveFolder)).toHaveLength(2)
  })

  it.each(['mkv', 'mp4'] as const)('stays a cover in an %s with subtitles', async (container) => {
    const track = { id: 'en', name: 'English', isAutomatic: false }
    const wanted = request(`subtitles ${container}`, { kind: 'best', container })
    const subtitles = { tracks: [track], embed: true }
    const { file, notes, ...saved } = await save({ ...wanted, subtitles, cover: coverOf('jpeg') })
    expect(notes).toEqual([])
    expect(saved.subtitles).toMatchObject({ saved: ['English'], place: 'inside' })
    expect(coversIn(file)).toEqual(WHOLE)
    const kinds = streamsOf(file).streams.filter(({ disposition }) => !disposition.attached_pic)
    expect(kinds.map(({ codec_type }) => codec_type)).toEqual(['video', 'audio', 'subtitle'])
    expect(streamsOf(file).streams.at(-1)?.disposition).not.toMatchObject({ default: 1 })
    expect(readdirSync(wanted.saveFolder)).toHaveLength(1)
  })

  it.each([
    ['flac', 'flac'],
    ['opus', 'libopus'],
  ])('can be put into %s, beside the title', async (ending, codec) => {
    const workFolder = join(root, `work ${ending}`)
    mkdirSync(workFolder)
    const args = [...AUDIO_INPUT, '-c:a', codec, '-metadata', 'title=Clip = 1']
    const merged = makeMedia(join(workFolder, `video.${ending}`), args)
    const before = dataOf(merged)
    const made = {
      request: request(`save ${ending}`, { kind: 'audio' }),
      workFolder,
      merged,
      parts: [],
      isStopped: () => false,
      onStart: () => undefined,
    }
    expect(await addCover(made, coverOf('jpeg'), new AbortController().signal)).toBe(true)
    expect(coversIn(merged)).toEqual(WHOLE)
    expect(dataOf(merged)).toBe(before)
    expect(JSON.stringify(streamsOf(merged))).toContain('Clip = 1')
  })

  it('can be cut to a square', async () => {
    const cover = coverOf('jpeg', true)
    const { file } = await save(request('square', { kind: 'audio', format: 'm4a' }, { cover }))
    expect(coversIn(file)).toEqual([['mjpeg', 1080, 1080]])
  })

  it('leaves WebM alone without a word', async () => {
    const { file, notes } = await save(
      request('webm', { kind: 'audio' }, { cover: coverOf('jpeg') }),
    )
    expect(notes).toEqual([])
    expect(file).toMatch(/\.webm$/)
    expect(coversIn(file)).toEqual([])
  })

  it.each([
    ['nothing', () => Promise.resolve(null)],
    ['an error', () => Promise.reject(new Error('offline'))],
    ['no picture', () => Promise.resolve({ type: 'jpeg' as const, bytes: Buffer.from('#EXTM3U') })],
  ])('is left out when the site sends %s, and the app says so', async (name, get) => {
    const cover = { isSquare: false, get }
    const { file, notes } = await save(request(name, { kind: 'audio', format: 'm4a' }, { cover }))
    expect(notes).toEqual(['no-cover'])
    expect(coversIn(file)).toEqual([])
  })

  it('is there once when a stopped download goes on, and nobody waits for the site', async () => {
    let asked = () => {}
    const asking = new Promise<void>((done) => (asked = done))
    const never = { isSquare: false, get: () => (asked(), new Promise<never>(() => undefined)) }
    const wanted = request('stopped', { kind: 'compatible' })
    const run = downloadVideo({ ...wanted, cover: never })
    await asking
    const begun = Date.now()
    await run.stop()
    const stopped = await run.result
    expect(Date.now() - begun).toBeLessThan(2000)
    if (stopped.status !== 'stopped') throw new Error(JSON.stringify(stopped))

    // As if it had been stopped just after the cover was added.
    const file = join(stopped.workFolder, 'video.mp4')
    const made = {
      request: wanted,
      workFolder: stopped.workFolder,
      merged: file,
      parts: [],
      isStopped: () => false,
      onStart: () => undefined,
    }
    expect(await addCover(made, coverOf('png'), new AbortController().signal)).toBe(true)
    const again = { ...wanted, workFolder: stopped.workFolder, cover: coverOf('jpeg') }
    expect(coversIn((await save(again)).file)).toEqual(WHOLE)
  })
})
