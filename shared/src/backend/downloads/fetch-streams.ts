import { readdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Programs } from '@shared/backend/engines/programs'
import type { JobLog } from '@platform/job-log'
import { runWatched } from '@shared/backend/common/run-watched'
import type { SavedNote } from '@shared/api'
import type { Part } from '@shared/facts/parts/part'
import type { RunResult } from '@shared/backend/common/running'
import { OF_PART } from '@shared/backend/engines/ffmpeg-args'
import type { DownloadSettings } from '@shared/backend/video/download-settings'
import { isPartProgress, isProgressLine, PART_PROGRESS_ARGS, PROGRESS_ARGS } from './progress'
import { SlowWatch } from './slow-watch'
import { CHANGED, StreamSizes } from './stream-sizes'
import { chosenStreams, isSamePlan, savePlan } from '@shared/backend/video/stream-plan'
import { emptyWorkFolder, trimUnfinished } from './work-folder'
import { commonArgs, INFO_FILE, isMessage, ytDlp } from '@shared/backend/engines/yt-dlp'

/** What yt-dlp makes when it takes the sound out of a video. */
const SOUND_FILE = /\.(m4a|mp3|aac|opus|ogg|flac|wav|aiff|mka)$/

const RETRIES = '3'
/** Seconds to wait before each new attempt: 5, 15 and 45. */
const RETRY_SLEEP = 'exp=5:45:3'
// yt-dlp puts a carriage return after "ERROR:", so that part is a line of its own.
const GAVE_UP = /^\[download\] Got error: .*Giving up after \d+/

/** The separate streams and the merged file in a job's temporary folder. */
interface WorkFiles {
  /** The finished file, if yt-dlp got that far. */
  merged?: string
  /** Complete video and audio streams, kept so they can be merged again. */
  streams: string[]
}

export async function findWorkFiles(
  workFolder: string,
  { container, takesSoundOut }: Pick<DownloadSettings, 'container' | 'takesSoundOut'>,
): Promise<WorkFiles> {
  const names = (await readdir(workFolder)).filter((name) => !/\.(part|ytdl|json)$/.test(name))
  const streams = names.filter((name) => /^video\.f[^.]+\.[^.]+$/.test(name))
  const single = names.filter((name) => /^video\.[^.]+$/.test(name))
  const isWanted = (name: string) =>
    container ? extname(name) === `.${container}` : !takesSoundOut || SOUND_FILE.test(name)
  const merged = single.find(isWanted)
  return {
    streams: streams.map((name) => join(workFolder, name)),
    ...(merged && { merged: join(workFolder, merged) }),
  }
}

/** A limit that can be taken away while the download runs. */
export interface SpeedLimit {
  megabytes: number
  lifted: AbortSignal
}

export interface FetchOptions {
  programs: Programs
  video: { id: string }
  /** What yt-dlp returned when the details were read. */
  infoJson: string
  settings: DownloadSettings
  workFolder: string
  /** Replaces the waiting times in tests, in yt-dlp's own notation. */
  retrySleep?: string
  /** Fetches exactly these streams, as yt-dlp names them, instead of choosing. */
  streams?: string
  /** Downloads only this part, see additions/cut-parts.ts. */
  part?: Part
  speedLimit?: SpeedLimit
  /** So many are downloaded at once if a stream comes in pieces. */
  pieces?: number
  /** Called when the site did not like that. */
  onRefused?: () => void
  /** Asks the site for new addresses. Answers with nothing if it has none. */
  readAgain?: () => Promise<string | undefined>
  log?: JobLog
  onLine?: (line: string) => void
}

export interface FetchRun {
  /** With where the file begins in the video, if only a part was downloaded. */
  result: Promise<
    RunResult & {
      output: string
      startsAt?: number
      /** Of the recording of a stream. */
      recordedSeconds?: number
      notes?: SavedNote[]
      /** The site did not say how large a file is, so its end can be missing. */
      isUnsaid?: boolean
    }
  >
  stop: () => Promise<void>
}

/** What the plugin says about the full picture that it found. */
const PART_START = /^@part ([\d.]+)$/

const partArgs = ({ start, end }: Part, { expects }: DownloadSettings) => [
  ...['--download-sections', `*${start}-${end ?? 'inf'}`],
  '--downloader-args',
  // Without a picture, the sound can begin exactly at the start.
  `ffmpeg_o:${[...PART_PROGRESS_ARGS, ...OF_PART, ...(expects.video ? [] : ['-vn'])].join(' ')}`,
]

/** What the site says when it does not like several pieces at once. Then one after the other comes. */
const REFUSED = /^\[download\] Got error: HTTP Error \d+/

/** Downloads the streams into the job's folder and merges them there. */
export async function fetchStreams(options: FetchOptions): Promise<FetchRun> {
  const { programs, video, settings, workFolder, part, speedLimit, log, onLine } = options
  const { retrySleep = RETRY_SLEEP } = options
  const isLimited = () => speedLimit !== undefined && !speedLimit.lifted.aborted
  let { infoJson, pieces = 1 } = options
  let messages: string[] = []
  let gaveUp = false
  let isStopped = false
  let startsAt = part?.start
  let chosen: string[] | undefined
  let planning: Promise<void> | undefined
  /** The next yt-dlp goes on from the files of this one. */
  let goesOn = false
  const startAgain = () => {
    if (isStopped) return
    goesOn = true
    void program.stop()
  }
  const watch = new SlowWatch()
  let sizes = new StreamSizes()
  const readAgain = async () => {
    log?.write('This is extremely slow, so the site is asked for the streams once more')
    const fresh = await options.readAgain?.()
    if (!fresh || !chosen || !isSamePlan(infoJson, fresh, chosen)) return
    infoJson = fresh
    // The site may also hold back those who take several pieces.
    pieces = 1
    startAgain()
  }
  const start = async () => {
    await writeFile(join(workFolder, INFO_FILE), infoJson)
    // The limit is for each piece, so there must be only one.
    // Several at once need the record of additions/keep-pieces.ts.
    const atOnce = isLimited() || !programs.ytDlp.keep ? 1 : pieces
    return runWatched({
      folder: workFolder,
      beforeAgain: () => trimUnfinished(workFolder),
      ...ytDlp(programs),
      args: [
        ...commonArgs(programs, video.id, programs.ytDlp.keep),
        ...settings.args,
        ...(options.streams ? ['-f', options.streams] : []),
        ...(part ? partArgs(part, settings) : []),
        ...(isLimited() ? ['--limit-rate', `${speedLimit!.megabytes}M`] : []),
        ...(atOnce > 1 ? ['--concurrent-fragments', `${atOnce}`] : []),
        '--keep-video',
        '--no-mtime',
        '--retries',
        RETRIES,
        '--fragment-retries',
        RETRIES,
        '--retry-sleep',
        retrySleep,
        '--retry-sleep',
        `fragment:${retrySleep}`,
        // A missing piece must stop the download, or the video would have a hole in it.
        '--abort-on-unavailable-fragments',
        '--newline',
        ...PROGRESS_ARGS,
        // A name relative to the working folder keeps "%" in folder names safe.
        '--output',
        'video.%(ext)s',
        '--load-info-json',
        INFO_FILE,
      ],
      cwd: workFolder,
      log,
      shouldLog: (line) => !isProgressLine(line) && !(part && isPartProgress(line)),
      onLine: (line, source) => {
        if (goesOn || !isMessage(line)) return
        sizes.read(line)
        if (atOnce > 1 && REFUSED.test(line)) {
          pieces = 1
          options.onRefused?.()
          return startAgain()
        }
        onLine?.(line)
        if (part && isPartProgress(line)) return
        if (source === 'stderr') messages.push(line)
        startsAt = Number(PART_START.exec(line)?.[1] ?? startsAt)
        const streams = chosenStreams(line)
        // Without the plan, a later attempt only has to start from the beginning.
        if (streams) {
          chosen = streams
          planning = savePlan(workFolder, infoJson, streams).catch(() => undefined)
        }
        if (!isLimited() && watch.isSlow(line)) void readAgain().catch(() => undefined)
        // yt-dlp would go on with the other stream and wait just as long again.
        if (GAVE_UP.test(line)) {
          gaveUp = true
          void program.stop()
        }
      },
    })
  }
  let program = await start()
  if (isLimited()) speedLimit?.lifted.addEventListener('abort', startAgain, { once: true })
  const finished = async (): Promise<RunResult> => {
    let beganAnew = false
    for (;;) {
      const run = await program.finished
      if (isStopped) return run
      // Half of one file and half of another would be a broken video, whatever yt-dlp made of them.
      const { hasChanged } = sizes
      if (hasChanged && beganAnew) {
        messages.push(CHANGED)
        return { code: 1, reason: 'exited' }
      }
      if (!hasChanged && (!goesOn || (run.reason === 'exited' && run.code === 0))) return run
      goesOn = false
      gaveUp = false
      messages = []
      if (hasChanged) {
        log?.write('The site changed a file during the download, so everything is downloaded again')
        beganAnew = true
        sizes = new StreamSizes()
        await emptyWorkFolder(workFolder)
      } else await trimUnfinished(workFolder)
      program = await start()
      // The user can stop it between two programs.
      if (isStopped) await program.stop()
    }
  }
  return {
    result: finished().then(async (run) => {
      speedLimit?.lifted.removeEventListener('abort', startAgain)
      await planning
      return {
        ...(gaveUp ? { code: 1, reason: 'exited' as const } : run),
        output: messages.join('\n'),
        ...(part && { startsAt }),
        isUnsaid: sizes.isUnsaid,
      }
    }),
    stop: () => {
      isStopped = true
      return program.stop()
    },
  }
}
