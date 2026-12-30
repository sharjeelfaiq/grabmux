import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { lookInside } from '@shared/backend/engines/look-inside'
import { COLOURS, TONE } from './local-minute'
import { ffprobe, makeMedia } from './local-video'

let dir: string
let mp4: string
const place = (name: string) => join(dir, name)
const copy = (name: string, from: string, ...args: string[]) =>
  makeMedia(place(name), ['-i', from, ...args, '-c', 'copy'])

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-inside-'))
  mp4 = makeMedia(place('both.mp4'), [
    ...[...TONE, ...COLOURS, '-c:v', 'libopenh264', '-c:a', 'aac', '-movflags', '+faststart'],
  ])
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const look = (...files: string[]) => lookInside(ffprobe, files)
/** Only the first part of the file arrived. */
function cutOff(file: string, share = 0.7): string {
  const data = readFileSync(file)
  const cut = join(dir, `cut-${share}${extname(file)}`)
  writeFileSync(cut, data.subarray(0, Math.round(data.length * share)))
  return cut
}

describe('lookInside', () => {
  const kinds: [name: string, make: () => string][] = [
    ['an MP4', () => mp4],
    [
      'an MP4 in pieces',
      () => copy('pieces.mp4', mp4, '-movflags', 'dash+frag_keyframe+global_sidx'),
    ],
    ['an MKV', () => copy('both.mkv', mp4)],
    ['a WebM', () => makeMedia(place('sound.webm'), [...TONE, '-c:a', 'libopus', '-b:a', '64k'])],
    ['an MP3', () => makeMedia(place('sound.mp3'), [...TONE, '-c:a', 'libmp3lame'])],
    ['an M4A', () => copy('sound.m4a', mp4, '-vn', '-movflags', '+faststart')],
  ]
  it.each(kinds)('tells %s that is complete from one that is cut off', async (_, make) => {
    const file = make()
    const whole = await look(file)
    expect(whole).toMatchObject({ isWhole: true, isCutOff: false, knowsEnd: true })
    expect(whole.seconds).toBeCloseTo(60, 0)
    for (const share of [0.3, 0.7, 0.9]) {
      expect(await look(cutOff(file, share))).toMatchObject({ isWhole: false, isCutOff: true })
    }
  })

  // The first seconds are silent, so that a length that is guessed from them is far too long.
  const quiet = ['-af', "volume='if(lt(t,10),0,1)':eval=frame"]
  it.each([
    ['sound.aac', [...quiet, '-c:a', 'aac']],
    ['bare.mp3', [...quiet, '-c:a', 'libmp3lame', '-q:a', '2', '-write_xing', '0']],
    ['sound.ogg', ['-c:a', 'libopus']],
  ])('knows that a piece of %s would look complete', async (name, args) => {
    const file = makeMedia(place(name), [...TONE, ...args])
    const whole = await look(file)
    expect(whole).toMatchObject({ isCutOff: false, knowsEnd: false })
    expect(whole.seconds).toBeCloseTo(60, 0)
    expect(await look(cutOff(file))).toMatchObject({ knowsEnd: false })
  })

  it('is not misled by subtitles that go on after the picture', async () => {
    writeFileSync(place('late.srt'), '1\n00:00:58,000 --> 00:01:05,000\nBye\n')
    const file = copy('late.mkv', mp4, '-i', place('late.srt'), '-map', '0', '-map', '1')
    const whole = await look(file)
    expect(whole).toMatchObject({ isWhole: true, isCutOff: false })
    expect(whole.seconds).toBeCloseTo(60, 0)
    expect(await look(cutOff(file))).toMatchObject({ isWhole: false, isCutOff: true })
  })

  it('finds what joining hides: one stream that is cut off', async () => {
    const picture = copy('picture.mkv', mp4, '-an')
    const sound = copy('sound.mkv', mp4, '-vn')
    expect(await look(picture, sound)).toMatchObject({ isWhole: true })
    expect(await look(cutOff(picture), sound)).toMatchObject({ isWhole: false, isCutOff: true })
    // Joined, the file itself has no fault any more, but picture and sound do not end together.
    const joined = makeMedia(place('joined.mkv'), [
      '-i',
      cutOff(picture),
      '-i',
      sound,
      '-c',
      'copy',
    ])
    expect(await look(joined)).toMatchObject({ isWhole: false })
  })

  it('finds a hole', async () => {
    const drop = String.raw`noise=drop=gt(pts*tb\,20)*lt(pts*tb\,30)`
    const hole = copy('hole.mkv', mp4, '-bsf:v', drop, '-bsf:a', drop)
    expect(await look(hole)).toMatchObject({ isWhole: false, isCutOff: false })
  })

  it('does not count a cover picture, and knows nothing good about a file that it cannot read', async () => {
    const cover = makeMedia(place('cover.png'), [...COLOURS, '-frames:v', '1'])
    const sound = copy('with cover.m4a', mp4, '-vn')
    const covered = makeMedia(place('covered.m4a'), [
      ...['-i', sound, '-i', cover, '-map', '0', '-map', '1', '-c', 'copy'],
      ...['-disposition:v', 'attached_pic'],
    ])
    expect(await look(covered)).toMatchObject({ isWhole: true })
    writeFileSync(place('text.mp4'), 'This is no video.')
    expect(await look(place('text.mp4'))).toMatchObject({ isWhole: false })
  })
})
