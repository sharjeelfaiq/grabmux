import { rename } from 'node:fs/promises'
import { dirname, extname, join } from 'node:path'
import { exactPicture } from '@platform/convert-picture'
import { runWatched } from '@shared/backend/common/run-watched'
import { lengthOf, type Part } from '@shared/facts/parts/part'
import { isAnywhere } from '@shared/facts/sites/sites'
import { openFile } from '@shared/backend/engines/file-formats'
import type { Programs } from '@shared/backend/engines/programs'
import { withCuts } from './cuts'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import { COPY_ALL, OF_PART, argsForEnding } from '@shared/backend/engines/ffmpeg-args'
import { deleteParts, type MergedVideo } from '@shared/backend/downloads/finish-video'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import { OF_PICTURE, probe } from '@shared/backend/engines/probe'
import { remakeFile } from '@shared/backend/engines/remake-file'

/** What FFmpeg can open by itself on both systems. */
const PROTOCOLS = /^(https?|m3u8|m3u8_native|http_dash_segments)$/
/** Behind the full picture, so that rounding never leads to the one before it. */
const BEHIND = 0.01
/** Nobody sees a shorter shift, so nothing has to be converted for it. */
const VISIBLE_SECONDS = 0.05

/** Whether only the needed piece can be downloaded. Otherwise the whole video is, and then cut. */
export const canFetchParts = ({ id, formats }: Pick<VideoDetails, 'id' | 'formats'>): boolean =>
  // FFmpeg fetches a part, and it opens its connections without the guard of only-public.ts.
  !isAnywhere(id) && formats.every(({ protocol }) => PROTOCOLS.test(protocol ?? 'https'))

/** The same for one download. It needs Grabmux's own files for yt-dlp. */
export const fetchesPart = (programs: Programs, details: VideoDetails): boolean =>
  programs.ytDlp.keep !== undefined && canFetchParts(details)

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

/** From here on, the download is about a file that begins there in the video. */
export const requestOfPart = (
  request: DownloadRequest,
  { end }: Part,
  startsAt: number,
): DownloadRequest => {
  const length = request.video.durationSeconds ?? Infinity
  return withCuts(request, [{ from: startsAt, to: Math.min(end ?? length, length) }])
}

/** Cuts the part out of the whole video and deletes the rest. Answers with nothing if that fails. */
export async function cutWhole(video: MergedVideo, part: Part): Promise<MergedVideo | undefined> {
  const { merged, workFolder, request } = video
  // The site said that the video is longer than it is.
  if (part.start >= (request.video.durationSeconds ?? Infinity)) return undefined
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
    const args = [
      ...OF_PICTURE,
      '-read_intervals',
      `+${start}%+#1`,
      '-show_entries',
      'packet=pts_time',
    ]
    const { packets } = await probe(video, args)
    startsAt = Math.min(start, Math.max(0, packets[0]?.pts_time ?? start))
  }
  if (isStopped()) return undefined
  const program = runWatched({
    folder: dirname(file),
    file: request.programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      ...(startsAt > 0 ? ['-ss', `${startsAt + (hasPicture ? BEHIND : 0)}`] : []),
      ...(end === null ? [] : ['-t', `${end - startsAt}`]),
      ...[...openFile(merged), ...copyPart(extname(merged)), file],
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
  ...[...COPY_ALL, ...OF_PART, ...argsForEnding(ending)],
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
  const extra = part.start - (request.cuts?.[0]?.from ?? part.start)
  if (extra < VISIBLE_SECONDS) return video
  const { onCutting } = request
  onCutting?.(0)
  const exact = requestOfPart(original, part, part.start)
  const { streams } = await probe(video, [
    ...[...OF_PICTURE, '-show_entries', 'stream=codec_name,width,height,avg_frame_rate'],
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
        ...argsForEnding(ending),
      ],
      onDone: onCutting,
    },
  )
  if (!file) return undefined
  return { ...video, request: exact, merged: file, parts: [...video.parts, video.merged] }
}
