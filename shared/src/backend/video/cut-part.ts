import { rename } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { z } from 'zod'
import { exactPicture } from '@platform/convert-picture'
import { runProgram } from '@platform/run-program'
import { lengthOf, type Part } from '@shared/part'
import type { Programs } from '../engines/programs'
import type { Chapter } from './chapters'
import type { DownloadRequest } from './download-video'
import { COPY_ALL, OF_PART, startFast } from './ffmpeg-args'
import { deleteParts, type MergedVideo } from './finish-video'
import type { VideoDetails, VideoFormat } from './parse-details'
import { remakeFile } from './remake-file'

/** What FFmpeg can open by itself on both systems. */
const PROTOCOLS = /^(https?|m3u8|m3u8_native|http_dash_segments)$/
/** Behind the full picture, so that rounding never leads to the one before it. */
const BEHIND = 0.01
/** Nobody sees a shorter shift, so nothing has to be converted for it. */
const VISIBLE_SECONDS = 0.05

/** Whether only the needed piece can be downloaded. Otherwise the whole video is, and then cut. */
export const canFetchParts = (formats: readonly VideoFormat[]): boolean =>
  formats.every(({ protocol }) => PROTOCOLS.test(protocol ?? 'https'))

/** The same for one download. It needs Grabmux's own files for yt-dlp. */
export const fetchesPart = (programs: Programs, { formats }: VideoDetails): boolean =>
  programs.ytDlp.keep !== undefined && canFetchParts(formats)

/** A video as if it had only this part. Its sizes are estimates then. */
export function detailsOfPart(details: VideoDetails, part: Part | undefined): VideoDetails {
  if (!part) return details
  const { durationSeconds, formats } = details
  const seconds = lengthOf(part, durationSeconds)
  const share = seconds !== null && durationSeconds ? seconds / durationSeconds : null
  const ofPart = (bytes: number | null | undefined) =>
    bytes && share !== null ? Math.round(bytes * share) : null
  return {
    ...details,
    durationSeconds: seconds,
    formats: formats.map((format) => ({
      ...format,
      filesize: ofPart(format.filesize),
      filesize_approx: ofPart(format.filesize_approx),
    })),
  }
}

/** The chapters in a part, counted from its beginning. */
export function chaptersIn(chapters: readonly Chapter[], from: number, to: number): Chapter[] {
  return chapters.flatMap(({ title, startSeconds, endSeconds }) => {
    const start = Math.max(startSeconds, from)
    const end = Math.min(endSeconds, to)
    // A rest of the chapter before is only there because of the full picture.
    return end - start < 1 ? [] : [{ title, startSeconds: start - from, endSeconds: end - from }]
  })
}

/** From here on, the download is about a file that begins there in the video. */
export function requestOfPart(request: DownloadRequest, part: Part, startsAt: number) {
  const { video, chapters = [] } = request
  const end = part.end ?? video.durationSeconds
  return {
    ...request,
    video: { ...video, durationSeconds: end === null ? null : end - startsAt },
    chapters: chaptersIn(chapters, startsAt, end ?? Infinity),
    cut: { from: startsAt, to: end ?? Infinity },
  }
}

const probed = z.object({
  packets: z.array(z.object({ pts_time: z.coerce.number() })).default([]),
  streams: z
    .array(
      z.object({
        codec_name: z.string().optional(),
        width: z.number().default(0),
        height: z.number().default(0),
        avg_frame_rate: z.string().default(''),
      }),
    )
    .default([]),
})

/** What FFprobe says about the picture of a file. */
async function probe({ request, merged, onStart }: MergedVideo, args: string[]) {
  const lines: string[] = []
  const program = runProgram({
    file: request.programs.ffprobe.path,
    args: ['-v', 'error', '-select_streams', 'V:0', ...args, '-of', 'json', '-i', merged],
    timeLimitMs: 60_000,
    log: request.log,
    onLine: (line, source) => {
      if (source === 'stdout') lines.push(line)
    },
  })
  onStart(program.stop)
  await program.finished
  return probed.parse(JSON.parse(lines.join('\n')))
}

/** Cuts the part out of the whole video and deletes the rest. Answers with nothing if that fails. */
export async function cutWhole(video: MergedVideo, part: Part): Promise<MergedVideo | undefined> {
  const { merged, workFolder } = video
  const cut = await cutOut(video, part, join(workFolder, `part${extname(merged)}`))
  if (!cut) return undefined
  await deleteParts(video.parts)
  await rename(cut.merged, merged)
  return { ...cut, merged }
}

/**
 * Copies the part of a video into this file. Nothing is converted, so the picture begins at the full
 * picture before the start. Answers with nothing if that fails.
 */
export async function cutOut(
  video: MergedVideo,
  part: Part,
  file: string,
): Promise<MergedVideo | undefined> {
  const { request, merged, onStart, isStopped } = video
  const { start, end } = part
  const hasPicture = request.settings.expects.video
  let startsAt = start
  if (hasPicture && start > 0) {
    const args = ['-read_intervals', `+${start}%+#1`, '-show_entries', 'packet=pts_time']
    const { packets } = await probe(video, args)
    startsAt = Math.min(start, Math.max(0, packets[0]?.pts_time ?? start))
  }
  if (isStopped()) return undefined
  const program = runProgram({
    file: request.programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      ...(startsAt > 0 ? ['-ss', `${startsAt + (hasPicture ? BEHIND : 0)}`] : []),
      ...(end === null ? [] : ['-t', `${end - startsAt}`]),
      ...['-i', merged, ...copyPart(extname(merged)), file],
    ],
    log: request.log,
  })
  onStart(program.stop)
  const { code } = await program.finished
  if (code !== 0 || isStopped()) return undefined
  return { ...video, merged: file, parts: [], request: requestOfPart(request, part, startsAt) }
}

/** A copied FLAC would still tell the length of the whole. The sound stays the same to the last bit. */
const copyPart = (ending: string) => [
  ...[...COPY_ALL, ...OF_PART, ...startFast(ending)],
  ...(ending === '.flac' ? ['-c:a', 'flac'] : []),
]

const bitsFor = (width: number, height: number, rate: number) =>
  Math.round(Math.max(1_000_000, width * height * 0.1 * (Math.min(rate, 30) + rate) * 0.5))

function rateOf(text: string): number {
  const [pictures = 0, seconds = 1] = text.split('/').map(Number)
  return pictures > 0 && seconds > 0 ? pictures / seconds : 30
}

/**
 * Takes away what stands before the start. For that, the picture has to be made again, and the sound is
 * copied. Answers with the video as it was if nothing stands there, and with nothing if it fails.
 */
export async function cutExactly(
  video: MergedVideo,
  part: Part,
  original: DownloadRequest,
): Promise<MergedVideo | undefined> {
  const { request } = video
  const extra = part.start - (request.cut?.from ?? part.start)
  if (extra < VISIBLE_SECONDS) return video
  const { onCutting } = request
  onCutting?.(0)
  const exact = requestOfPart(original, part, part.start)
  const { streams } = await probe(video, [
    ...['-show_entries', 'stream=codec_name,width,height,avg_frame_rate'],
  ])
  const [picture] = streams
  if (!picture) return undefined
  const { width, height, avg_frame_rate, codec_name } = picture
  const { decode, encode } = exactPicture(codec_name)
  // H.264 cannot be in a WebM.
  const ending = extname(video.merged) === '.webm' ? '.mkv' : extname(video.merged)
  const file = await remakeFile(
    { ...video, request: exact },
    {
      name: `exact${ending}`,
      before: decode,
      args: [
        ...['-ss', `${extra}`, ...COPY_ALL, ...encode],
        ...['-b:v', `${bitsFor(width, height, rateOf(avg_frame_rate))}`],
        ...startFast(ending),
      ],
      onDone: onCutting,
    },
  )
  if (!file) return undefined
  return { ...video, request: exact, merged: file, parts: [...video.parts, video.merged] }
}
