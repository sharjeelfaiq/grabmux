import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { QualityChoice } from '@shared/quality'
import { downloadSettings } from '@shared/backend/video/download-settings'
import {
  downloadVideo,
  failureKind,
  type DownloadRequest,
} from '@shared/backend/video/download-video'
import type { Picture } from '@shared/backend/video/fetch-picture'
import { saveFiles } from '@shared/backend/video/save-files'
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
): DownloadRequest {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  return {
    ...{ programs: local.programs, infoJson: local.infoJson, saveFolder },
    video: { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 },
    settings: downloadSettings(quality, [180]),
    extras: { kinds: ['picture'], getPicture },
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
    expect(result).toEqual({ status: 'saved', file, files, notes: [] })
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
    expect(result).toEqual({ status: 'saved', file, notes: [] })
    expect(readdirSync(wanted.saveFolder)).toEqual([`${NAME}.mp4`])
  })
})

describe('the preview picture without the video', () => {
  const alone = { kind: 'files', extras: ['picture'] } satisfies QualityChoice

  it('is saved under the name of the video', async () => {
    const wanted = request('alone', of('jpeg'), alone)
    const file = join(wanted.saveFolder, `${NAME}.jpg`)
    expect(await saveFiles(wanted).result).toEqual({ status: 'saved', file, notes: [] })
    expect(readdirSync(wanted.saveFolder)).toEqual([`${NAME}.jpg`])
  })

  it('explains when there is none', async () => {
    const result = await saveFiles(request('nothing', () => Promise.resolve(null), alone)).result
    if (result.status !== 'failed') throw new Error(JSON.stringify(result))
    expect(await failureKind(result)).toBe('no-files')
  })

  it('stops at once while the site does not answer', async () => {
    const run = saveFiles(request('stopped', () => new Promise(() => {}), alone))
    await new Promise((done) => setTimeout(done, 200))
    await run.stop()
    expect(await run.result).toMatchObject({ status: 'stopped' })
  })
})
