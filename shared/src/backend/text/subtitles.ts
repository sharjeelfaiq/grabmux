import { rm, stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { threeLetterCode } from '@shared/facts/text/language-codes'
import {
  trackName,
  type SubtitleFormat,
  type SubtitleResult,
  type SubtitleTrack,
} from '@shared/facts/text/subtitles'
import { openFile } from '@shared/backend/engines/file-formats'
import type { Programs } from '@shared/backend/engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { runWatched } from '@shared/backend/common/run-watched'
import { moveWithoutOverwriting, savedName } from '@platform/saving'
import { COPY_ALL } from '@shared/backend/engines/ffmpeg-args'
import { checkFile, type Expected } from '@shared/backend/engines/check-file'
import { cutSubtitles } from '@shared/backend/parts/cut-subtitles'
import type { Cut } from '@shared/backend/parts/cuts'
import { asText } from './plain-text'
import { INFO_FILE } from '@shared/backend/engines/yt-dlp'
import { commonArgs, ytDlp } from '@shared/backend/engines/yt-dlp'

export interface WantedSubtitles {
  tracks: readonly SubtitleTrack[]
  /** The names of languages that the user always wants, and that this video does not have. */
  notOffered?: readonly string[]
  embed: boolean
  /** Of a file beside the video. */
  format?: SubtitleFormat
  /** Hears those of the whole video, before they are cut or changed. */
  onFetched?: (files: SubtitleFile[]) => Promise<void>
}

interface Options {
  programs: Programs
  video: { id: string }
  workFolder: string
  /** The file has only these pieces of the video. */
  cuts?: readonly Cut[]
  log?: JobLog
  onStart: (stop: () => Promise<void>) => void
}

export interface SubtitleFile {
  track: SubtitleTrack
  file: string
}

const TIME_LIMIT_MS = 120_000
/** YouTube soon refuses more translations when they are asked for without a pause. */
const PAUSE = ['--sleep-subtitles', '2']
const TOO_MANY = /subtitles for '?([\w-]+)'?: .*HTTP Error 429/

export interface FetchedSubtitles {
  files: SubtitleFile[]
  /** The site did not give these out, because it was asked too often. */
  refused: SubtitleTrack[]
  /** Nobody says anything in the part that is saved. */
  silent: SubtitleTrack[]
  /** What yt-dlp said about those that failed. */
  output?: string
}

/** The same as files that have only the words. */
async function asTexts(all: FetchedSubtitles): Promise<FetchedSubtitles> {
  const texts = await Promise.all(all.files.map(asText))
  const isMissing = (_: unknown, index: number) => texts[index] === undefined
  const silent = all.files.filter(isMissing).map(({ track }) => track)
  const files = texts.filter((file) => file !== undefined)
  return { ...all, files, silent: [...all.silent, ...silent] }
}

/** Downloads subtitles into the work folder. Those that fail are left out. */
export async function fetchSubtitles(
  options: Options,
  wanted: WantedSubtitles,
): Promise<FetchedSubtitles> {
  const { programs, video, workFolder, cuts, log, onStart } = options
  const { tracks, embed, format = 'srt' } = wanted
  if (tracks.length === 0) return { files: [], refused: [], silent: [] }
  // Inside a video, they are written in the way of that file.
  const last = embed ? 'srt' : format
  // Grabmux can cut only this type, and makes a text of it.
  const type = cuts || last === 'txt' ? 'srt' : last
  const refused = new Set<string>()
  const messages: string[] = []
  const program = runProgram({
    ...ytDlp(programs),
    args: [
      ...commonArgs(programs, video.id, programs.ytDlp.keep),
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
      if (/^(ERROR|WARNING):/.test(line)) messages.push(line)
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
  const all = {
    files: files.flat(),
    refused: tracks.filter(({ id }) => refused.has(id)),
    silent: [],
    output: messages.join('\n'),
  }
  await wanted.onFetched?.(all.files)
  if (cuts) return cutFetched(all, options, wanted)
  return last === 'txt' ? asTexts(all) : all
}

/** The same for one piece of the video, in the work folder of that piece. They have to be SRT. */
export async function cutFetched(
  { files, refused }: FetchedSubtitles,
  { programs, workFolder, cuts = [{ from: 0, to: Infinity }], log, onStart }: Options,
  { embed, format = 'srt' }: WantedSubtitles,
): Promise<FetchedSubtitles> {
  const last = embed ? 'srt' : format
  const silent: SubtitleTrack[] = []
  const all: SubtitleFile[] = []
  for (const { track, file } of files) {
    const output = join(workFolder, basename(file))
    const how = { ffmpeg: programs.ffmpeg.path, output, log, onStart }
    const own = await cutSubtitles(file, cuts, last === 'txt' ? 'srt' : last, how)
    if (own) all.push({ track, file: own })
    else silent.push(track)
  }
  const cut = { files: all, refused, silent }
  return last === 'txt' ? asTexts(cut) : cut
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
  const program = runWatched({
    folder: workFolder,
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y', ...openFile(video)],
      ...subtitles.flatMap(({ file }) => openFile(file)),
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
export const saveBeside = (
  video: string,
  folder: string,
  subtitles: readonly SubtitleFile[],
): Promise<SubtitleFile[]> => saveSubtitles(subtitles, { folder, name: savedName(video) })

/** Moves them to this place. The name of each language is added. */
export async function saveSubtitles(
  subtitles: readonly SubtitleFile[],
  { folder, name }: { folder: string; name: string },
): Promise<SubtitleFile[]> {
  const saved: SubtitleFile[] = []
  for (const { track, file } of subtitles) {
    try {
      const place = `${name}${fileSuffix(track)}`
      const moved = await moveWithoutOverwriting(file, folder, place, extname(file))
      saved.push({ track, file: moved })
    } catch {
      // It is reported as missing.
    }
  }
  return saved
}

export function subtitleResult(
  wanted: WantedSubtitles,
  saved: readonly SubtitleTrack[],
  where: 'inside' | 'beside' | 'alone',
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
    place: where === 'beside' && wanted.embed ? 'beside-instead' : where,
  }
}
