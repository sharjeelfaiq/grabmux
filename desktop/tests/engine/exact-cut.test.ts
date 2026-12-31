import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { cutExactly, cutOut } from '@shared/backend/parts/cut-part'
import { ffmpeg, ffprobe, makeMedia, programs } from './local-video'

// An exact cut makes only the pictures before the first full one again. All others stay what they are, and
// not one is missing, doubled or at another time (GM-537).
let root: string
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-exact-'))
})
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const SECONDS = 16
/** For rounding, as in seam.ts. */
const STEP = 0.0015
interface Kind {
  name: string
  rate?: string
  /** A full picture comes after so many pictures. */
  every?: number
  codec: string[]
  sound?: string[] | null
}
const AAC = ['-c:a', 'aac']
const OPUS = ['-c:a', 'libopus']
const H264 = ['-c:v', 'libopenh264', '-pix_fmt', 'yuv420p']
const VP9 = ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8']
const AV1 = ['-c:v', 'libsvtav1', '-preset', '12']
const HDR = ['-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt2020', '-color_trc', 'smpte2084']
/** Its pictures are stored in another order than they are shown, as on most sites. Our encoders cannot do that. */
const OUT_OF_ORDER = join(
  import.meta.dirname,
  '../../../mobile/tests/device/media/out-of-order.mp4',
)

function whole({ name, rate = '30', every = 120, codec, sound = AAC }: Kind): string {
  const file = join(root, name)
  makeMedia(file, [
    ...['-f', 'lavfi', '-i', `testsrc2=size=320x180:rate=${rate}:duration=${SECONDS}`],
    ...['-f', 'lavfi', '-i', `sine=frequency=440:duration=${SECONDS}`],
    ...['-map', '0:v', ...codec, '-g', `${every}`],
    ...(sound ? ['-map', '1:a', ...sound] : []),
  ])
  return file
}

/** A fingerprint of each picture, and when it is shown. */
function picturesOf(file: string) {
  const args = ['-v', 'error', '-i', file, '-map', '0:V:0', '-fps_mode', 'passthrough']
  const lines = execFileSync(ffmpeg, [...args, '-f', 'framemd5', '-'])
    .toString()
    .split('\n')
  return lines.flatMap((line) => (/^\d/.test(line) ? [line.split(',').at(-1)!.trim()] : []))
}
const ask = (file: string, entries: string) =>
  execFileSync(ffprobe, [
    ...['-v', 'error', '-select_streams', 'V:0', '-show_entries', entries, '-of', 'csv=p=0', file],
  ]).toString()
const timesOf = (file: string) =>
  ask(file, 'frame=pts_time')
    .split('\n')
    .map((line) => parseFloat(line))
    .filter(Number.isFinite)

let run = 0
async function cut(source: string, start: number, end: number | null, isStopped = () => false) {
  const workFolder = join(root, `run-${(run += 1)}`)
  mkdirSync(workFolder)
  const merged = join(workFolder, `video${extname(source)}`)
  copyFileSync(source, merged)
  const steps: number[] = []
  const logged: string[] = []
  const request = {
    programs,
    video: { id: 'localvid_01', title: 'Clip', durationSeconds: SECONDS },
    settings: { args: [], expects: { video: true, audio: false } },
    onCutting: (done: number) => steps.push(done),
    log: { write: (line: string) => logged.push(line) },
  } as unknown as DownloadRequest
  const video: MergedVideo = {
    ...{ request, workFolder, merged, parts: [] },
    ...{ isStopped: () => steps.length > 0 && isStopped(), onStart: () => undefined },
  }
  const part = { start, end, isExact: true as const }
  const rough = await cutOut(video, part, join(workFolder, `part${extname(source)}`))
  const exact = rough && (await cutExactly(rough, part, request))
  const file = exact?.merged ?? ''
  const isCopied = /exact\.\w+$/.test(file)
  return { file, isCopied, workFolder, steps, said: logged.join('\n') }
}

/** Cuts it, and compares each picture with the one of the video. Answers with those that are not the same. */
async function compare(source: string, start: number, end: number | null, mayLack = 0) {
  const { file, isCopied, steps, said } = await cut(source, start, end)
  const isInside = (time: number) =>
    time >= start - STEP && time < (end ?? Number.POSITIVE_INFINITY) - STEP
  const all = timesOf(source)
  const wanted = all.filter(isInside)
  const shown = timesOf(file)
  expect(shown.length, said).toBeLessThanOrEqual(wanted.length)
  expect(shown.length, said).toBeGreaterThanOrEqual(wanted.length - mayLack)
  const shifts = shown.map((time, i) => Math.abs(time - shown[0]! - (wanted[i]! - wanted[0]!)))
  expect(Math.max(...shifts), said).toBeLessThan(0.005)
  if (isCopied) expect(steps).toEqual([...steps].sort((a, b) => a - b))
  const before = picturesOf(source).slice(all.findIndex(isInside))
  const again = picturesOf(file).flatMap((picture, i) => (picture === before[i] ? [] : [i]))
  return { again, count: wanted.length, isCopied, said, file }
}

const KINDS: Kind[] = [
  { name: 'h264-24.mp4', rate: '24000/1001', codec: H264 },
  { name: 'h264-60.mp4', rate: '60', every: 200, codec: H264 },
  { name: 'h264.mkv', codec: H264, sound: OPUS },
  { name: 'vp9-30.webm', rate: '30000/1001', codec: VP9, sound: OPUS },
  { name: 'vp9-60.mp4', rate: '60', every: 240, codec: VP9 },
  { name: 'av1-25.mp4', rate: '25', codec: AV1 },
  { name: 'av1-hdr.webm', codec: [...AV1, ...HDR], sound: OPUS },
  { name: 'few-full.mkv', every: 300, codec: VP9, sound: OPUS },
  { name: 'many-full.mp4', every: 10, codec: H264 },
  { name: 'silent.mp4', codec: H264, sound: null },
]
const PARTS = [
  [2.825, 12.825],
  [5.225, null],
  [0.225, 11.825],
] as const

describe('an exact cut', () => {
  it.concurrent.each(KINDS.map((kind) => [kind.name, kind] as const))(
    'copies all pictures behind the first full one of %s',
    async (_, kind) => {
      const source = whole(kind)
      for (const [start, end] of PARTS) {
        const { again, isCopied, said, count } = await compare(
          source,
          start,
          end,
          kind.name === 'h264.mkv' ? 1 : 0,
        )
        // The test programs of a Linux computer store H.264 out of order too, and an MKV cannot keep that.
        if (kind.name === 'h264.mkv' && !isCopied) continue
        expect(isCopied, said).toBe(true)
        const inside = again.filter((i) => i >= (kind.every ?? 120) && i < count - 5)
        expect(inside, said).toEqual([])
      }
    },
  )

  it('makes the last pictures again too when they are stored behind one that is not wanted', async () => {
    const ends = [12.825, 12.858, 12.892, 12.925]
    const found = await Promise.all(ends.map((end) => compare(OUT_OF_ORDER, 2.825, end)))
    for (const { again, count, isCopied, said } of found) {
      expect(isCopied, said).toBe(true)
      expect(again.filter((i) => i >= 36 && i < count - 3)).toEqual([])
    }
    // At least one of them needs that, or this test shows nothing.
    expect(found.some(({ again, count }) => again.some((i) => i >= count - 3))).toBe(true)
  })

  it('makes everything again in an MKV that is stored out of order, from the right place on', async () => {
    const source = join(root, 'out-of-order.mkv')
    makeMedia(source, ['-i', OUT_OF_ORDER, '-c', 'copy'])
    for (const [start, end] of PARTS) {
      // The normal cut of such a file already leaves out its last picture.
      expect((await compare(source, start, end, 1)).isCopied).toBe(false)
    }
  })

  it('makes everything again when the part has no full picture', async () => {
    const source = whole({ name: 'short.mp4', codec: VP9 })
    const { isCopied, file } = await compare(source, 4.825, 6.225)
    expect(isCopied).toBe(false)
    expect(ask(file, 'stream=codec_name').trim()).toBe('h264')
  })

  it('leaves a video that was filmed sideways turned', async () => {
    const [plain, turned] = [whole({ name: 'plain.mp4', codec: H264 }), join(root, 'turned.mp4')]
    makeMedia(turned, ['-display_rotation', '90', '-i', plain, '-c', 'copy'])
    const { isCopied, file, said } = await compare(turned, 2.825, 12.825)
    expect(isCopied, said).toBe(true)
    const rotation = 'stream=width,height:stream_side_data=rotation'
    expect(ask(file, rotation)).toBe(ask(turned, rotation))
  })

  it('stops in the middle and leaves the video', async () => {
    const source = whole({ name: 'stopped.mp4', codec: VP9 })
    const { file, workFolder } = await cut(source, 2.825, 12.825, () => true)
    expect(file).toBe('')
    expect(readdirSync(workFolder)).toContain('part.mp4')
  })
})
