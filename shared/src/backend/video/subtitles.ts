import { rm, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { trackName, type SubtitleResult, type SubtitleTrack } from '@shared/subtitles'
import type { Programs } from '../engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { moveWithoutOverwriting, savedName } from '@platform/saving'
import { COPY_ALL } from './ffmpeg-args'
import { checkFile, type Expected } from './check-file'
import { INFO_FILE } from './fetch-streams'
import { threeLetterCode } from './language-codes'
import { commonArgs } from './yt-dlp'

export interface WantedSubtitles {
  tracks: readonly SubtitleTrack[]
  embed: boolean
}

interface Options {
  programs: Programs
  workFolder: string
  log?: JobLog
  onStart: (stop: () => Promise<void>) => void
}

interface SubtitleFile {
  track: SubtitleTrack
  file: string
}

const TIME_LIMIT_MS = 120_000

/** Downloads subtitles into the work folder. Those that fail are left out. */
export async function fetchSubtitles(
  { programs, workFolder, log, onStart }: Options,
  tracks: readonly SubtitleTrack[],
): Promise<SubtitleFile[]> {
  const program = runProgram({
    file: programs.ytDlp.path,
    args: [
      ...commonArgs(programs),
      '--skip-download',
      // One language that fails must not stop the others.
      '--ignore-errors',
      '--write-subs',
      '--write-auto-subs',
      '--sub-langs',
      tracks.map(({ id }) => id).join(','),
      '--sub-format',
      'srt/vtt/best',
      '--convert-subs',
      'srt',
      '--output',
      'subs.%(ext)s',
      '--load-info-json',
      INFO_FILE,
    ],
    cwd: workFolder,
    timeLimitMs: TIME_LIMIT_MS,
    log,
  })
  onStart(program.stop)
  await program.finished
  const files = await Promise.all(
    tracks.map(async (track) => {
      const file = join(workFolder, `subs.${track.id}.srt`)
      const size = await stat(file).then(
        (found) => found.size,
        () => 0,
      )
      return size > 0 ? [{ track, file }] : []
    }),
  )
  return files.flat()
}

/** Makes a copy of the video with the subtitles in it. Answers with nothing if that fails. */
export async function embedSubtitles(
  { programs, workFolder, log, onStart }: Options,
  video: string,
  subtitles: readonly SubtitleFile[],
  expected: Expected,
): Promise<string | undefined> {
  const isMp4 = extname(video) === '.mp4'
  const output = join(workFolder, `with-subtitles${extname(video)}`)
  const program = runProgram({
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-i', video],
      ...subtitles.flatMap(({ file }) => ['-i', file]),
      ...COPY_ALL,
      ...subtitles.flatMap((_, i) => ['-map', `${i + 1}:s`]),
      ...['-c:s', isMp4 ? 'mov_text' : 'srt'],
      ...subtitles.flatMap(({ track }, i) => [
        ...[`-metadata:s:s:${i}`, `language=${threeLetterCode(track.id)}`],
        ...[`-metadata:s:s:${i}`, `${isMp4 ? 'handler_name' : 'title'}=${trackName(track)}`],
      ]),
      // Players show subtitles when the user turns them on.
      ...(isMp4 ? ['-movflags', '+faststart'] : ['-default_mode', 'infer_no_subs']),
      output,
    ],
    log,
  })
  onStart(program.stop)
  const { code } = await program.finished
  // The last subtitle may end after the picture, so the length is not compared again.
  const isGood =
    code === 0 &&
    !(await checkFile(
      programs.ffprobe.path,
      output,
      { ...expected, durationSeconds: null },
      log,
      onStart,
    ))
  if (isGood) return output
  await rm(output, { force: true }).catch(() => undefined)
  return undefined
}

const fileSuffix = ({ id, isAutomatic }: SubtitleTrack) =>
  `.${id.replace(/-orig$/, '')}${isAutomatic ? '-auto' : ''}`

/** How much longer the names of subtitle files are than the name of the video. */
export const longestSuffix = (tracks: readonly SubtitleTrack[]): number =>
  Math.max(0, ...tracks.map((track) => fileSuffix(track).length))

/** Moves subtitles beside the finished video, under the same name. */
export async function saveBeside(
  video: string,
  saveFolder: string,
  subtitles: readonly SubtitleFile[],
): Promise<SubtitleTrack[]> {
  const saved: SubtitleTrack[] = []
  const name = savedName(video)
  for (const { track, file } of subtitles) {
    try {
      await moveWithoutOverwriting(file, saveFolder, `${name}${fileSuffix(track)}`, '.srt')
      saved.push(track)
    } catch {
      // It is reported as missing. The video is already safe.
    }
  }
  return saved
}

export function subtitleResult(
  wanted: WantedSubtitles,
  saved: readonly SubtitleTrack[],
  isInside: boolean,
): SubtitleResult {
  return {
    saved: saved.map(trackName),
    missing: wanted.tracks.filter((track) => !saved.includes(track)).map(trackName),
    place: isInside ? 'inside' : wanted.embed ? 'beside-instead' : 'beside',
  }
}
