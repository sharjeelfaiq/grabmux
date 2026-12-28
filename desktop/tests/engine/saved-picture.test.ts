import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { pictureAt } from '@shared/backend/saved/picture-at'
import { AUDIO_INPUT, ffmpeg, ffprobe, makeMedia } from './local-video'

type Options = Parameters<typeof pictureAt>[0]

// With the real FFmpeg, and files as Grabmux saves them.

const id = 'aqz-KE-bpKQ'
let folder: string
let video: string
let small: string
let sound: string

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-saved-'))
  // Two seconds of red, and then two of blue.
  const colours = ['red', 'blue'].flatMap((colour) => {
    return ['-f', 'lavfi', '-i', `color=${colour}:size=1920x1080:rate=10:duration=2`]
  })
  const joined = ['-filter_complex', 'concat=n=2', '-c:v', 'libopenh264']
  video = makeMedia(join(folder, "It's 100% %d & [red].mp4"), [...colours, ...joined])
  const portrait = ['-f', 'lavfi', '-i', 'color=red:size=360x640:rate=10:duration=1']
  small = makeMedia(join(folder, 'small.mkv'), [...portrait, '-c:v', 'libopenh264'])
  const cover = makeMedia(join(folder, 'cover.jpg'), [
    ...['-f', 'lavfi', '-i', 'color=green:size=320x320', '-frames:v', '1'],
  ])
  const withCover = ['-map', '0', '-map', '1', '-c:v', 'copy', '-disposition:v', 'attached_pic']
  sound = makeMedia(join(folder, 'sound.m4a'), [...AUDIO_INPUT, '-i', cover, ...withCover])
}, 60_000)
afterAll(() => rmSync(folder, { recursive: true, force: true }))

const saved = (facts: object) => ({
  ...{ videoId: id, title: 'Colours', quality: { kind: 'best' }, cuts: [null], file: video },
  ...facts,
})
const look = (seconds: number, ...items: object[]) => {
  const options = {
    programs: async () => ({ ffmpeg: { path: ffmpeg } }),
    settings: { get: () => ({ sponsorParts: 'keep' }) },
    history: { list: () => items },
  }
  return pictureAt(options as unknown as Options, id, seconds)
}

/** The size of a picture and the colour that it has on average. */
async function pictureOf(reply: ReturnType<typeof look>) {
  const answer = await reply
  if (!answer.ok) throw new Error(answer.message)
  const file = join(folder, 'answer.jpg')
  writeFileSync(file, answer.jpeg)
  const show = ['-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0']
  const size = execFileSync(ffprobe, [...show, file], { encoding: 'utf8' }).trim()
  const one = ['-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
  const [red = 0, , blue = 0] = execFileSync(ffmpeg, ['-v', 'error', '-i', file, ...one])
  return { size, colour: red > blue ? 'red' : 'blue', isExact: answer.isExact }
}

it('gives the picture of the time that was asked for, not larger than needed', async () => {
  const size = 'mjpeg,1280,720'
  expect(await pictureOf(look(0.5, saved({})))).toEqual({ size, colour: 'red', isExact: true })
  expect(await pictureOf(look(3, saved({})))).toEqual({ size, colour: 'blue', isExact: true })
  expect((await pictureOf(look(0, saved({ file: small })))).size).toBe('mjpeg,360,640')
  // Nothing stays behind beside the videos.
  expect(readdirSync(folder).filter((name) => name.startsWith('.'))).toEqual([])
})

it('finds the time in a part of the video, and in the right one of several files', async () => {
  const part = saved({ cuts: [[{ from: 60, to: 64 }]] })
  expect(await pictureOf(look(63, part))).toMatchObject({ colour: 'blue', isExact: true })
  expect(await look(5, part)).toMatchObject({
    ...{ ok: false, message: expect.stringContaining('0:05, because it was left out') },
  })
  const cuts = [[{ from: 0, to: 60 }], [{ from: 60, to: null }]]
  const files = [
    { title: 'One', file: small },
    { title: 'Two', file: video },
  ]
  expect(await pictureOf(look(63, saved({ file: small, cuts, files })))).toMatchObject({
    colour: 'blue',
  })
  // From before Grabmux wrote down how a file was cut.
  const old = saved({ cuts: undefined, quality: { kind: 'best', part: { from: 60, to: 64 } } })
  expect(await pictureOf(look(3, old))).toMatchObject({ colour: 'blue', isExact: false })
})

it('says why there is no picture', async () => {
  const why = async (reply: ReturnType<typeof look>) => {
    const answer = await reply
    return answer.ok ? 'a picture' : answer.message
  }
  expect(await why(look(1))).toContain('not among the saved videos')
  expect(await why(look(1, saved({ file: join(folder, 'gone.mp4') })))).toContain('moved, renamed')
  expect(await why(look(1, saved({ quality: { kind: 'audio' }, file: sound })))).toContain('sound')
  // A cover is no picture of the video.
  expect(await why(look(1, saved({ file: sound })))).toContain('found no picture')
  expect(await why(look(100, saved({})))).toContain('may be shorter')
  // The same video was saved twice, and one of the files is still there.
  const both = [saved({ file: join(folder, 'gone.mp4') }), saved({})]
  expect(await pictureOf(look(3, ...both))).toMatchObject({ colour: 'blue' })
})
