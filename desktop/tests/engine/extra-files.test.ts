import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Extra } from '@shared/facts/video/extras'
import type { QualityChoice } from '@shared/facts/video/quality'
import { factsOf } from '@shared/backend/files/about-files'
import { parseDetails } from '@shared/backend/video/parse-details'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import type { Picture } from '@shared/backend/files/fetch-picture'
import { saveFiles } from '@shared/backend/downloads/save-files'
import { ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

let root: string
let local: LocalVideo
const pictures = new Map<Picture['type'], Picture>()

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-extras-'))
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    info['chapters'] = [
      { title: 'One', start_time: 0, end_time: 1 },
      { title: 'Two', start_time: 1, end_time: 3 },
    ]
  })
  for (const type of ['jpeg', 'webp', 'png'] as const) {
    const input = ['-f', 'lavfi', '-i', 'testsrc2=size=1920x1080', '-frames:v', '1']
    const file = makeMedia(join(root, `picture.${type}`), input)
    pictures.set(type, { type, bytes: readFileSync(file) })
  }
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const NAME = 'Local clip [localvid_01]'
const of = (type: Picture['type']) => () => Promise.resolve(pictures.get(type)!)

function request(
  name: string,
  getPicture: () => Promise<Picture | null>,
  quality: QualityChoice = { kind: 'compatible' },
  kinds: readonly Extra[] = ['picture'],
): DownloadRequest {
  const read = parseDetails(local.infoJson)
  if (read.status !== 'ok') throw new Error('The clip could not be read')
  const { details } = read
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  return {
    ...{ programs: local.programs, infoJson: local.infoJson, saveFolder },
    video: { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 },
    settings: downloadSettings(quality, [180]),
    extras: { kinds, getPicture, getFacts: () => factsOf(details, local.infoJson) },
  }
}

function sizeOf(file: string): string {
  const show = ['-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0']
  return execFileSync(ffprobe, ['-v', 'error', ...show, file])
    .toString()
    .trim()
}

describe('the preview picture as its own file', () => {
  it.each([
    ['jpeg', 'jpg'],
    ['png', 'png'],
  ] as const)('stays as the site sends it: %s', async (type, ending) => {
    const wanted = request(type, of(type))
    const result = await downloadVideo(wanted).result
    const file = join(wanted.saveFolder, `${NAME}.mp4`)
    const picture = join(wanted.saveFolder, `${NAME}.${ending}`)
    const files = [
      { title: 'Video', file },
      { title: 'Preview picture', file: picture },
    ]
    expect(result).toEqual({ status: 'saved', file, files, cuts: [null], notes: [] })
    expect(readFileSync(picture).equals(pictures.get(type)!.bytes)).toBe(true)
    expect(readdirSync(wanted.saveFolder)).toHaveLength(2)
  })

  it('becomes a JPG of the same size when it is a WebP', async () => {
    const wanted = request('webp', of('webp'), { kind: 'audio' })
    const result = await downloadVideo(wanted).result
    expect(result).toMatchObject({ status: 'saved', files: [{ title: 'Sound' }, {}] })
    expect(sizeOf(join(wanted.saveFolder, `${NAME}.jpg`))).toBe('mjpeg,1920,1080')
  })

  it('lies in the folder of the chapters when the video is split', async () => {
    const wanted = request('split', of('jpeg'))
    const chapters = [
      { title: 'One', startSeconds: 0, endSeconds: 1, number: '1' },
      { title: 'Two', startSeconds: 1, endSeconds: 3, number: '2' },
    ]
    const split = { chapters, keepsWhole: false }
    const result = await downloadVideo({ ...wanted, split }).result
    if (result.status !== 'saved') throw new Error(JSON.stringify(result))
    expect(result.files?.map(({ title }) => title)).toEqual(['One', 'Two', 'Preview picture'])
    expect(existsSync(join(wanted.saveFolder, NAME, `${NAME}.jpg`))).toBe(true)
  })

  it.each([
    ['none', () => Promise.resolve(null)],
    ['lost', () => Promise.reject(new TypeError('fetch failed'))],
  ])('never costs the video: %s', async (name, getPicture) => {
    const wanted = request(name, getPicture)
    const file = join(wanted.saveFolder, `${NAME}.mp4`)
    const result = await downloadVideo(wanted).result
    expect(result).toEqual({ status: 'saved', file, cuts: [null], notes: [] })
    expect(readdirSync(wanted.saveFolder)).toEqual([`${NAME}.mp4`])
  })
})

describe('what the page of the video says', () => {
  const kinds = ['description', 'link', 'details'] as const
  const none = () => Promise.resolve(null)
  const names = ['json', 'txt', 'url'].map((ending) => `${NAME}.${ending}`)

  it('is saved beside the video', async () => {
    const wanted = request('about', none, { kind: 'compatible' }, kinds)
    const result = await downloadVideo(wanted).result
    if (result.status !== 'saved') throw new Error(JSON.stringify(result))
    const titles = ['Video', 'Description', 'Link to the page', 'Details file']
    expect(result.files?.map(({ title }) => title)).toEqual(titles)
    expect(readdirSync(wanted.saveFolder).sort()).toEqual([...names, `${NAME}.mp4`].sort())
    const link = 'https://www.youtube.com/watch?v=localvid_01'
    const read = (ending: string) =>
      readFileSync(join(wanted.saveFolder, `${NAME}.${ending}`), 'utf8')
    expect(read('txt')).toContain(link)
    expect(read('url')).toContain(`URL=${link}`)
    expect(JSON.parse(read('json'))).toMatchObject({ title: 'Local: clip', link })
  })

  it('is saved without the video, also when the picture is missing', async () => {
    const quality = { kind: 'files', extras: ['picture', ...kinds] } satisfies QualityChoice
    const wanted = request('about-alone', none, quality, quality.extras)
    expect(await saveFiles(wanted).result).toMatchObject({ status: 'saved', notes: ['no-extras'] })
    expect(readdirSync(wanted.saveFolder).sort()).toEqual(names)
  })
})

describe('a photo of a story', () => {
  const photo = (name: string, getPicture: () => Promise<Picture | null>) => {
    const wanted = request(name, getPicture, { kind: 'photo' })
    return { ...wanted, video: { ...wanted.video, isPhoto: true as const } }
  }

  it.each([
    ['jpeg', 'jpg'],
    ['webp', 'webp'],
  ] as const)('is saved exactly as the site sends it: %s', async (type, ending) => {
    const wanted = photo(`photo-${type}`, of(type))
    const file = join(wanted.saveFolder, `${NAME}.${ending}`)
    expect(await saveFiles(wanted).result).toEqual({
      status: 'saved',
      file,
      notes: [],
    })
    expect(readFileSync(file).equals(pictures.get(type)!.bytes)).toBe(true)
    expect(readdirSync(wanted.saveFolder)).toHaveLength(1)
  })

  it('says that the site refused it when it does not come', async () => {
    const result = await saveFiles(photo('photo-none', () => Promise.resolve(null))).result
    if (result.status !== 'failed') throw new Error(JSON.stringify(result))
    expect(await failureKind(result, 'youtube')).toBe('refused')
  })
})

describe('the preview picture without the video', () => {
  const alone = { kind: 'files', extras: ['picture'] } satisfies QualityChoice

  it('is saved under the name of the video', async () => {
    const wanted = request('alone', of('jpeg'), alone)
    const file = join(wanted.saveFolder, `${NAME}.jpg`)
    expect(await saveFiles(wanted).result).toEqual({
      status: 'saved',
      file,
      notes: [],
    })
    expect(readdirSync(wanted.saveFolder)).toEqual([`${NAME}.jpg`])
  })

  it('explains when there is none', async () => {
    const result = await saveFiles(request('nothing', () => Promise.resolve(null), alone)).result
    if (result.status !== 'failed') throw new Error(JSON.stringify(result))
    expect(await failureKind(result, 'youtube')).toBe('no-files')
  })

  it('stops at once while the site does not answer', async () => {
    const run = saveFiles(request('stopped', () => new Promise(() => {}), alone))
    await new Promise((done) => setTimeout(done, 200))
    await run.stop()
    expect(await run.result).toMatchObject({ status: 'stopped' })
  })
})
