import { mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Programs } from '../engines/programs'
import type { JobLog } from '@platform/job-log'
import { runProgram } from '@platform/run-program'
import { workBase } from '@platform/saving'
import type { RunResult } from '../running'
import type { DownloadSettings } from './download-settings'
import { isProgressLine, PROGRESS_ARGS } from './progress'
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
  log?: JobLog
  onLine?: (line: string) => void
}

export interface FetchRun {
  result: Promise<RunResult & { output: string }>
  stop: () => Promise<void>
}

/** Downloads the streams into the job's folder and merges them there. */
export async function fetchStreams(options: FetchOptions): Promise<FetchRun> {
  const { programs, settings, workFolder, log, onLine } = options
  const { retrySleep = RETRY_SLEEP } = options
  const messages: string[] = []
  let gaveUp = false
  let planning: Promise<void> | undefined
  await writeFile(join(workFolder, INFO_FILE), options.infoJson)
  const program = runProgram({
    file: programs.ytDlp.path,
    args: [
      ...commonArgs(programs),
      ...settings.args,
      ...(options.streams ? ['-f', options.streams] : []),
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
    shouldLog: (line) => !isProgressLine(line),
    onLine: (line, source) => {
      if (!isMessage(line)) return
      if (source === 'stderr') messages.push(line)
      onLine?.(line)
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
  return {
    result: program.finished.then(async (run) => {
      await planning
      return {
        ...(gaveUp ? { code: 1, reason: 'exited' as const } : run),
        output: messages.join('\n'),
      }
    }),
    stop: program.stop,
  }
}
