import { writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { sameKindOfPicture } from '@platform/convert-picture'
import { readBytes } from '@platform/files'
import { runWatched } from '@shared/backend/common/run-watched'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { argsForEnding, secondsDone } from '@shared/backend/engines/ffmpeg-args'
import { openFile, openOwnList } from '@shared/backend/engines/file-formats'
import { OF_PICTURE, probe } from '@shared/backend/engines/probe'
import { remakeFile } from '@shared/backend/engines/remake-file'
import { planSeam, STEP } from './seam'

/** Farther away, making everything again is not much slower. It also keeps the list of pictures short. */
const LOOK_SECONDS = 60
/** Behind a picture, so that rounding never leads to the one before it. */
const BEHIND = 0.01
/** Nobody notices this, and the clock of a WebM is not more exact. */
const LATE = 0.005
/** So many pictures behind the seam are compared. */
const COMPARED = 4
/** These files do not keep when a picture is decoded, and FFmpeg guesses it wrong at the seam. */
const KEEPS_NO_ORDER = /^\.(mkv|webm)$/
const TIMES = 'packet=pts_time,dts_time,flags'

/**
 * Makes only the pictures before the first full one again, in the format of the video, and copies all
 * others and the sound. Answers with nothing where that is not possible or does not fit exactly.
 */
export async function remakeStart(
  video: MergedVideo,
  /** How long after the first picture of the file the part begins. */
  extra: number,
  /** The download as one of exactly the part. */
  exact: DownloadRequest,
  bitsFor: (picture: { width: number; height: number; avg_frame_rate: string }) => number,
): Promise<string | undefined> {
  const { merged, workFolder, request } = video
  const seconds = exact.video.durationSeconds
  const list = (args: string[]) => probe(video, args, true)
  const first = await list([
    ...[...OF_PICTURE, '-read_intervals', `%+${extra + LOOK_SECONDS}`, '-show_entries'],
    `${TIMES}:stream=codec_name,pix_fmt,width,height,avg_frame_rate:format=start_time`,
  ])
  const [picture] = first.streams
  const encode = picture && sameKindOfPicture(picture.codec_name, picture.pix_fmt)
  if (!encode) return undefined
  // FFmpeg counts from where the file begins, and that can be a moment beside its first picture.
  const zero = first.format.start_time
  const start = (first.pictures[0]?.shown ?? zero) + extra
  const end = seconds === null ? Infinity : start + seconds
  // Without an end FFprobe sometimes stops after any number of pictures, and calls that a success.
  const last =
    seconds === null
      ? undefined
      : await list([
          ...[...OF_PICTURE, '-read_intervals', `${Math.max(0, end - 1)}%+${LOOK_SECONDS}`],
          ...['-show_entries', TIMES],
        ])
  const seam = planSeam(first.pictures, last?.pictures, start, end)
  const ending = extname(merged)
  if (!seam || video.isStopped()) return undefined
  if (seam.delay > STEP && KEEPS_NO_ORDER.test(ending)) return undefined
  const made = [...encode, '-b:v', `${bitsFor(picture)}`, ...earlier(seam.delay)]
  const lines = ['ffconcat version 1.0']
  if (seam.before > 0) {
    const length = seam.full - seam.start + BEHIND
    const isMade = await makePictures(video, {
      ...{ name: `start${ending}`, from: seam.start - zero, count: seam.before, args: made },
      onDone: (done) => request.onCutting?.(Math.min(1, done / length)),
    })
    if (!isMade) return undefined
    lines.push(`file 'start${ending}'`, `duration ${length.toFixed(6)}`)
  }
  lines.push(`file '${basename(merged)}'`, `inpoint ${(seam.full + BEHIND).toFixed(6)}`)
  if (seam.stop !== undefined) lines.push(`outpoint ${(seam.stop - STEP / 2).toFixed(6)}`)
  if (seam.after) {
    const { start: at, count } = seam.after
    const name = `end${ending}`
    if (!(await makePictures(video, { name, from: at - zero, count, args: made, jumps: true }))) {
      return undefined
    }
    lines.push(`duration ${(at - seam.full - BEHIND).toFixed(6)}`, `file 'end${ending}'`)
  }
  const pieces = join(workFolder, 'exact.txt')
  await writeFile(pieces, `${lines.join('\n')}\n`)
  const file = await remakeFile(
    { ...video, request: exact },
    {
      name: `exact${ending}`,
      open: () => [...openOwnList(pieces), '-ss', `${seam.start - zero}`, ...openFile(merged)],
      args: [
        ...['-map', '0:V', '-map', '1:a?', '-map', '1:s?', '-c', 'copy'],
        ...['-copypriorss:a', '0', '-map_chapters', '-1', ...argsForEnding(ending)],
      ],
    },
  )
  const shown = first.pictures.map((one) => one.shown - seam.start)
  const wanted = shown.filter((time) => time >= -STEP && time < end - seam.start - STEP)
  const at = seam.full - seam.start
  if (!file || !(await fits(video, file, { wanted, at, full: seam.full - zero }))) return undefined
  return file
}

/** Then the pictures are decoded as early before they are shown as those that follow them. */
const earlier = (delay: number) =>
  delay > 0 ? ['-bsf:v', `setts=dts=DTS-${delay.toFixed(6)}/TB_OUT`] : []

interface Made {
  name: string
  from: number
  count: number
  /**
   * Whether FFmpeg jumps there. That is quicker, but the first picture of an AV1 can slip through when it
   * stands before the beginning of the file.
   */
  jumps?: boolean
  args: string[]
  onDone?: (seconds: number) => void
}

/**
 * Makes this many pictures of the file again, without its sound. They need the same kind of file, because
 * FFmpeg joins them without converting its clock.
 */
async function makePictures(
  { merged, workFolder, request, isStopped, onStart }: MergedVideo,
  { name, from, count, args, jumps = false, onDone }: Made,
): Promise<boolean> {
  const jump = ['-ss', `${Math.max(0, from - STEP)}`]
  const program = runWatched({
    folder: workFolder,
    file: request.programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-nostats', '-progress', 'pipe:1'],
      ...['-noautorotate', ...(jumps ? jump : []), ...openFile(merged), ...(jumps ? [] : jump)],
      ...['-map', '0:V:0', '-map_chapters', '-1', '-frames:v', `${count}`],
      ...['-fps_mode', 'passthrough', '-enc_time_base', 'demux', ...args, join(workFolder, name)],
    ],
    log: request.log,
    shouldLog: (_, source) => source === 'stderr',
    onLine: (line, source) => {
      const seconds = source === 'stdout' ? secondsDone(line) : undefined
      if (seconds !== undefined) onDone?.(seconds)
    },
  })
  onStart(program.stop)
  const { code } = await program.finished
  return code === 0 && !isStopped()
}

interface Fitting {
  /** When each picture at the beginning has to be shown. */
  wanted: number[]
  /** The seam in the new file, and the same picture in the old one. */
  at: number
  full: number
}

/** Whether each picture around the seam is there at its time, and those behind it are the ones of the video. */
async function fits(video: MergedVideo, file: string, { wanted, at, full }: Fitting) {
  const args = [...OF_PICTURE, '-read_intervals', `%+${at + 1}`, '-show_entries', TIMES]
  const { pictures } = await probe({ ...video, merged: file }, args, true)
  const inOrder = (times: number[]) => times.sort((a, b) => a - b)
  const [begin = 0, ...others] = inOrder(pictures.map(({ shown }) => shown))
  const [, ...expected] = inOrder(wanted.filter((time) => time < at + 0.5))
  if (!expected.every((time, i) => Math.abs((others[i] ?? Infinity) - begin - time) < LATE)) {
    return false
  }
  const ours = await somePictures(video, file, at, 'new')
  const theirs = await somePictures(video, video.merged, full, 'old')
  return (
    ours.length > 0 &&
    ours.length === theirs.length &&
    ours.every((one, i) => isSame(one, theirs[i]!))
  )
}

const isSame = (one: Uint8Array, other: Uint8Array) =>
  one.length === other.length && one.every((byte, i) => byte === other[i])

/** Those right behind the full picture. Jumping to it exactly could end at the one before. */
async function somePictures(video: MergedVideo, file: string, from: number, name: string) {
  const picture = (number: number | string) => join(video.workFolder, `${name}-${number}.png`)
  const program = runWatched({
    folder: video.workFolder,
    file: video.request.programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-xerror'],
      ...['-noautorotate', '-ss', `${from + STEP}`, ...openFile(file)],
      // Small ones are enough, because a wrong picture is wrong everywhere.
      ...['-map', '0:V:0', '-frames:v', `${COMPARED}`, '-fps_mode', 'passthrough'],
      ...['-vf', 'scale=320:-2', picture('%d')],
    ],
    log: video.request.log,
  })
  video.onStart(program.stop)
  const { code } = await program.finished
  if (code !== 0) return []
  const read = Array.from({ length: COMPARED }, (_, i) =>
    readBytes(picture(i + 1)).catch(() => null),
  )
  return (await Promise.all(read)).filter((one) => one !== null)
}
