import { mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Programs } from '../engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { workBase } from '@platform/saving'
import type { SavedNote } from '@shared/api'
import type { Part } from '@shared/part'
import type { RunResult } from '../running'
import { OF_PART } from './ffmpeg-args'
import type { DownloadSettings } from './download-settings'
import { isPartProgress, isProgressLine, PART_PROGRESS_ARGS, PROGRESS_ARGS } from './progress'
import { chosenStreams, savePlan } from './stream-plan'
import { commonArgs, isMessage } from './yt-dlp'

export const INFO_FILE = 'info.json'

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

/** Creates the job's folder. On Windows it is in the save folder, so both are on one drive. */
export function createWorkFolder(saveFolder: string): Promise<string> {
  return mkdtemp(join(workBase(saveFolder), '.grabmux-'))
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
  /** What yt-dlp returned when the details were read. */
  infoJson: string
  settings: DownloadSettings
  workFolder: string
  /** Replaces the waiting times in tests, in yt-dlp's own notation. */
  retrySleep?: string
  /** Fetches exactly these streams, as yt-dlp names them, instead of choosing. */
  streams?: string
  /** Downloads only this part, see engines/cut-parts.ts. */
  part?: Part
  speedLimit?: SpeedLimit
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

/** Downloads the streams into the job's folder and merges them there. */
export async function fetchStreams(options: FetchOptions): Promise<FetchRun> {
  const { programs, settings, workFolder, part, speedLimit, log, onLine } = options
  const { retrySleep = RETRY_SLEEP } = options
  const isLimited = () => speedLimit !== undefined && !speedLimit.lifted.aborted
  const messages: string[] = []
  let gaveUp = false
  let startsAt = part?.start
  let planning: Promise<void> | undefined
  await writeFile(join(workFolder, INFO_FILE), options.infoJson)
  const start = () =>
    runProgram({
      file: programs.ytDlp.path,
      args: [
        ...commonArgs(programs, part && programs.ytDlp.keep),
        ...settings.args,
        ...(options.streams ? ['-f', options.streams] : []),
        ...(part ? partArgs(part, settings) : []),
        ...(isLimited() ? ['--limit-rate', `${speedLimit!.megabytes}M`] : []),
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
        if (!isMessage(line)) return
        onLine?.(line)
        if (part && isPartProgress(line)) return
        if (source === 'stderr') messages.push(line)
        startsAt = Number(PART_START.exec(line)?.[1] ?? startsAt)
        const chosen = chosenStreams(line)
        // Without the plan, a later attempt only has to start from the beginning.
        if (chosen) {
          planning = savePlan(workFolder, options.infoJson, chosen).catch(() => undefined)
        }
        // yt-dlp would go on with the other stream and wait just as long again.
        if (GAVE_UP.test(line)) {
          gaveUp = true
          void program.stop()
        }
      },
    })
  let wasLimited = isLimited()
  let isStopped = false
  let program = start()
  const lift = () => void program.stop()
  if (wasLimited) speedLimit?.lifted.addEventListener('abort', lift, { once: true })
  /** Without its limit, yt-dlp goes on from the files that it has. */
  const finished = async (): Promise<RunResult> => {
    const run = await program.finished
    speedLimit?.lifted.removeEventListener('abort', lift)
    if (run.reason !== 'stopped' || !wasLimited || isLimited() || isStopped || gaveUp) return run
    wasLimited = false
    program = start()
    return program.finished
  }
  return {
    result: finished().then(async (run) => {
      await planning
      return {
        ...(gaveUp ? { code: 1, reason: 'exited' as const } : run),
        output: messages.join('\n'),
        ...(part && { startsAt }),
      }
    }),
    stop: () => {
      isStopped = true
      return program.stop()
    },
  }
}
