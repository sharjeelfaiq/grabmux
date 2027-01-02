import { readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { runProgram } from '@platform/run-program'
import { runWatched } from '@shared/backend/common/run-watched'
import type { SavedNote } from '@shared/api'
import type { RecordingLimit } from '@shared/facts/live/recording-limit'
import { openFile } from '@shared/backend/engines/file-formats'
import { findWorkFiles, type FetchOptions, type FetchRun } from './fetch-streams'
import { INFO_FILE } from '@shared/backend/engines/yt-dlp'
import { argsForEnding } from '@shared/backend/engines/ffmpeg-args'
import { freeBytesIn } from '@shared/backend/files/folders'
import { commonArgs, isMessage, ytDlp } from '@shared/backend/engines/yt-dlp'

/** What additions/record-live.ts tells after each piece of the stream. */
const LIVE = '@live '
const progressSchema = z.object({
  /** How much of the stream was recorded. */
  seconds: z.number(),
  bytes: z.number(),
  /** How much is missing, because the connection was gone for too long. */
  missing: z.number(),
  /** Nothing new has come for some time. */
  waits: z.boolean(),
})
type Recorded = z.infer<typeof progressSchema>
const END = /^@live-end (ended|lost)$/

/** Joining the recording needs room for a copy, and the PC needs some for itself. */
const SPARE_BYTES = 300_000_000
const LOOK_FOR_ROOM_MS = 10_000

export interface RecordOptions extends FetchOptions {
  limit?: RecordingLimit
  /** The recording is already in the folder, and only its end is missing. */
  mergeOnly?: boolean
  onRecorded?: (recorded: Recorded) => void
  /** Called when the recording has ended and the file is made from it. */
  onJoining?: () => void
  /** Replaces the check of the drive in tests. */
  freeBytes?: (folder: string) => Promise<number>
}

interface RecordRun extends FetchRun {
  /** Ends the recording now. What there is becomes the file. */
  finish: () => Promise<void>
}

/** Its tracks have the names of streams that were downloaded, so they can be joined again later. */
const tracksIn = async (folder: string): Promise<string[]> =>
  (await readdir(folder)).filter((name) => /^video\.f\d\.(ts|mp4)$/.test(name)).sort()

/** Records a stream that is still running, until it ends or somebody ends it. */
export function recordLive(options: RecordOptions): RecordRun {
  const { workFolder, limit, mergeOnly, log } = options
  let current: { stop: () => Promise<void> } | undefined
  let isStopped = false
  let isRecording = !mergeOnly
  let recorded: Recorded | undefined
  /** Why it ended, if there is more to say than that. */
  let note: SavedNote | undefined

  const finish = async (why?: SavedNote) => {
    if (!isRecording) return
    isRecording = false
    note ??= why
    await current?.stop()
  }
  const isFull = async () => {
    // Before the first piece there is nothing to save, and ending would look like the user's choice.
    if (!recorded) return false
    const free = await (options.freeBytes ?? freeBytesIn)(workFolder).catch(() => Infinity)
    return free < recorded.bytes + SPARE_BYTES
  }

  const record = async () => {
    const { programs, settings, infoJson, onRecorded, onLine } = options
    const messages: string[] = []
    await writeFile(join(workFolder, INFO_FILE), infoJson)
    if (!isRecording) return ''
    const program = runProgram({
      ...ytDlp(programs),
      args: [
        ...commonArgs(programs, options.video.id, programs.ytDlp.keep),
        ...settings.args,
        ...['--no-mtime', '--newline', '--output', 'video.%(ext)s'],
        ...['--load-info-json', INFO_FILE],
      ],
      cwd: workFolder,
      log,
      shouldLog: (line) => !line.startsWith(LIVE),
      onLine: (line, source) => {
        if (line.startsWith(LIVE)) {
          const { data } = progressSchema.safeParse(JSON.parse(line.slice(LIVE.length)))
          if (!data) return
          recorded = data
          onRecorded?.(data)
          if (limit && isOver(limit, data)) void finish('live-limit')
          return
        }
        const [, end] = END.exec(line) ?? []
        if (end) {
          isRecording = false
          if (end === 'lost') note = 'live-lost'
        } else if (isMessage(line)) {
          onLine?.(line)
          if (source === 'stderr') messages.push(line)
        }
      },
    })
    current = program
    const timer = setInterval(() => {
      void isFull().then((hasNoRoom) => (hasNoRoom ? finish('live-full') : undefined))
    }, LOOK_FOR_ROOM_MS)
    await program.finished.finally(() => clearInterval(timer))
    // The recorder itself has ended. What it has is still good.
    if (isRecording && !isStopped) note = 'live-lost'
    isRecording = false
    return messages.join('\n')
  }

  const joined = async (output: string) => {
    const tracks = await tracksIn(workFolder)
    // It was joined the last time, and only could not be saved.
    if (mergeOnly && tracks.length === 0) {
      const { merged } = await findWorkFiles(workFolder, options.settings)
      if (merged) return { code: 0, reason: 'exited' as const, output }
    }
    if (isStopped || tracks.length === 0) {
      // Nothing had come yet when the user ended it.
      const isFailed = !isStopped && note === 'live-lost'
      return isFailed
        ? { code: 1, reason: 'exited' as const, output }
        : { code: null, reason: 'stopped' as const, output }
    }
    options.onJoining?.()
    const joining = joinTracks(options, tracks)
    current = joining
    const { lines, ...run } = await joining.result
    const notes: SavedNote[] = [
      ...(note ? [note] : []),
      ...(recorded && recorded.missing >= 1 ? ['live-gap' as const] : []),
    ]
    return { ...run, output: lines.join('\n'), notes, recordedSeconds: recorded?.seconds }
  }

  return {
    result: (mergeOnly ? Promise.resolve('') : record()).then(joined),
    finish: () => finish(),
    stop: async () => {
      isStopped = true
      await current?.stop()
    },
  }
}

const isOver = (limit: RecordingLimit, { seconds, bytes }: Recorded): boolean =>
  'minutes' in limit ? seconds >= limit.minutes * 60 : bytes >= limit.megabytes * 1024 * 1024

/** Makes the file that was asked for. Nothing is converted. */
function joinTracks({ programs, settings, workFolder, log }: FetchOptions, tracks: string[]) {
  const lines: string[] = []
  const { container, expects } = settings
  const ending = expects.video ? `.${container ?? 'mkv'}` : '.m4a'
  const program = runWatched({
    folder: workFolder,
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      // Picture and sound of a stream have the same clock, and the first pieces do not begin together.
      ...(tracks.length > 1 ? ['-copyts'] : []),
      ...tracks.flatMap((track) => openFile(join(workFolder, track))),
      ...(expects.video ? ['v', 'a'] : ['a']).flatMap((type) =>
        tracks.flatMap((_, index) => ['-map', `${index}:${type}?`]),
      ),
      ...['-c', 'copy', '-avoid_negative_ts', 'make_zero'],
      ...argsForEnding(ending),
      join(workFolder, `video${ending}`),
    ],
    log,
    onLine: (line) => lines.push(line),
  })
  return { stop: program.stop, result: program.finished.then((run) => ({ ...run, lines })) }
}
