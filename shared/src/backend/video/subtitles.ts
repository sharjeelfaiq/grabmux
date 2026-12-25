import { rm, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { threeLetterCode } from '@shared/language-codes'
import {
  trackName,
  type SubtitleFormat,
  type SubtitleResult,
  type SubtitleTrack,
} from '@shared/subtitles'
import type { Programs } from '../engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { moveWithoutOverwriting, savedName } from '@platform/saving'
import { COPY_ALL } from './ffmpeg-args'
import { checkFile, type Expected } from './check-file'
import { cutSubtitles, type Cut } from './cut-subtitles'
import { INFO_FILE } from './fetch-streams'
import { commonArgs } from './yt-dlp'

export interface WantedSubtitles {
  tracks: readonly SubtitleTrack[]
  /** The names of languages that the user always wants, and that this video does not have. */
  notOffered?: readonly string[]
  embed: boolean
  /** Of a file beside the video. */
  format?: SubtitleFormat
}

interface Options {
  programs: Programs
  workFolder: string
  /** The file has only this piece of the video. */
  cut?: Cut
  log?: JobLog
  onStart: (stop: () => Promise<void>) => void
}

interface SubtitleFile {
  track: SubtitleTrack
  file: string
}

const TIME_LIMIT_MS = 120_000
/** YouTube soon refuses more translations when they are asked for without a pause. */
const PAUSE = ['--sleep-subtitles', '2']
const TOO_MANY = /subtitles for '?([\w-]+)'?: .*HTTP Error 429/

interface FetchedSubtitles {
  files: SubtitleFile[]
  /** The site did not give these out, because it was asked too often. */
  refused: SubtitleTrack[]
  /** Nobody says anything in the part that is saved. */
  silent: SubtitleTrack[]
}

/** Downloads subtitles into the work folder. Those that fail are left out. */
export async function fetchSubtitles(
  { programs, workFolder, cut, log, onStart }: Options,
  { tracks, embed, format = 'srt' }: WantedSubtitles,
): Promise<FetchedSubtitles> {
  if (tracks.length === 0) return { files: [], refused: [], silent: [] }
  // Inside a video, they are written in the way of that file.
  const last = embed ? 'srt' : format
  // Grabmux can cut only this type.
  const type = cut ? 'srt' : last
  const refused = new Set<string>()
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
      type,
      ...(tracks.some(({ isTranslated }) => isTranslated) ? PAUSE : []),
      '--output',
      'subs.%(ext)s',
      '--load-info-json',
      INFO_FILE,
    ],
    cwd: workFolder,
    timeLimitMs: TIME_LIMIT_MS + tracks.length * 5000,
    log,
    onLine: (line) => {
      const [, id] = TOO_MANY.exec(line) ?? []
      if (id) refused.add(id)
    },
  })
  onStart(program.stop)
  await program.finished
  const files = await Promise.all(
    tracks.map(async (track) => {
      const file = join(workFolder, `subs.${track.id}.${type}`)
      const size = await stat(file).then(
        (found) => found.size,
        () => 0,
      )
      return size > 0 ? [{ track, file }] : []
    }),
  )
  const silent: SubtitleTrack[] = []
  const all: SubtitleFile[] = []
  for (const { track, file } of files.flat()) {
    const how = { ffmpeg: programs.ffmpeg.path, log, onStart }
    const own = cut ? await cutSubtitles(file, cut, last, how) : file
    if (own) all.push({ track, file: own })
    else silent.push(track)
  }
  return { files: all, refused: tracks.filter(({ id }) => refused.has(id)), silent }
}

/** Makes a copy of the video with the subtitles in it. Answers with nothing if that fails. */
export async function embedSubtitles(
  { programs, workFolder, log, onStart }: Options,
  video: string,
  subtitles: readonly SubtitleFile[],
  expected: Expected,
): Promise<string | undefined> {
  const isMp4 = /^\.(mp4|mov)$/.test(extname(video))
  const output = join(workFolder, `with-subtitles${extname(video)}`)
  const program = runProgram({
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-i', video],
      ...subtitles.flatMap(({ file }) => ['-i', file]),
      ...COPY_ALL,
      ...subtitles.flatMap((_, i) => ['-map', `${i + 1}:s`]),
      ...['-c:s', isMp4 ? 'mov_text' : extname(video) === '.webm' ? 'webvtt' : 'srt'],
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

const fileSuffix = ({ id, isAutomatic, isTranslated }: SubtitleTrack) =>
  `.${id.replace(/-orig$/, '')}${isTranslated ? '-translated' : isAutomatic ? '-auto' : ''}`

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
      await moveWithoutOverwriting(file, saveFolder, `${name}${fileSuffix(track)}`, extname(file))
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
  { refused, silent }: Partial<Pick<FetchedSubtitles, 'refused' | 'silent'>>,
): SubtitleResult {
  const reason = (track: SubtitleTrack) =>
    refused?.includes(track)
      ? ' (asked too often, try later)'
      : silent?.includes(track)
        ? ' (nothing is said in this part)'
        : ''
  return {
    saved: saved.map(trackName),
    missing: [
      ...wanted.tracks
        .filter((track) => !saved.includes(track))
        .map((track) => trackName(track) + reason(track)),
      ...(wanted.notOffered ?? []).map((name) => `${name} (this video has none)`),
    ],
    place: isInside ? 'inside' : wanted.embed ? 'beside-instead' : 'beside',
  }
}
