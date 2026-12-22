import { mkdtemp, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Programs } from '../engines/store'
import type { JobLog } from '../process/job-log'
import { runProgram, type RunResult } from '../process/run-program'
import type { DownloadSettings } from './download-settings'
import { commonArgs } from './yt-dlp'

/** The separate streams and the merged file in a job's temporary folder. */
export interface WorkFiles {
  /** The finished file, if yt-dlp got that far. */
  merged?: string
  /** Complete video and audio streams, kept so they can be merged again. */
  streams: string[]
}

/** Creates the job's folder inside the save folder, so both are on one drive. */
export function createWorkFolder(saveFolder: string): Promise<string> {
  return mkdtemp(join(saveFolder, '.grabmux-'))
}

export async function findWorkFiles(
  workFolder: string,
  container: DownloadSettings['container'],
): Promise<WorkFiles> {
  const names = (await readdir(workFolder)).filter((name) => !/\.(part|ytdl|json)$/.test(name))
  const streams = names.filter((name) => /^video\.f[^.]+\.[^.]+$/.test(name))
  const single = names.filter((name) => /^video\.[^.]+$/.test(name))
  const merged = container ? single.find((name) => extname(name) === `.${container}`) : single.at(0)
  return {
    streams: streams.map((name) => join(workFolder, name)),
    ...(merged && { merged: join(workFolder, merged) }),
  }
}

export interface FetchOptions {
  programs: Programs
  link: string
  settings: DownloadSettings
  workFolder: string
  log?: JobLog
  onLine?: (line: string) => void
}

export interface FetchRun {
  result: Promise<RunResult & { output: string }>
  stop: () => Promise<void>
}

/** Downloads the streams into the job's folder and merges them there. */
export function fetchStreams(options: FetchOptions): FetchRun {
  const { programs, settings, workFolder, log, onLine } = options
  const messages: string[] = []
  const program = runProgram({
    file: programs.ytDlp.path,
    args: [
      ...commonArgs(programs),
      ...settings.args,
      '--keep-video',
      '--no-mtime',
      '--newline',
      // A name relative to the working folder keeps "%" in folder names safe.
      '--output',
      'video.%(ext)s',
    ],
    links: [options.link],
    cwd: workFolder,
    log,
    onLine: (line, source) => {
      if (source === 'stderr') messages.push(line)
      onLine?.(line)
    },
  })
  return {
    result: program.finished.then((run) => ({ ...run, output: messages.join('\n') })),
    stop: program.stop,
  }
}
