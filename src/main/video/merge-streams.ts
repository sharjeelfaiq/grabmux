import { join } from 'node:path'
import { runProgram } from '../process/run-program'
import { findWorkFiles, type FetchOptions, type FetchRun } from './fetch-streams'

/** Joins streams that were downloaded before. Copies them without re-encoding. */
export async function mergeStreams(
  options: Pick<FetchOptions, 'programs' | 'settings' | 'workFolder' | 'log'>,
): Promise<FetchRun> {
  const { programs, settings, workFolder, log } = options
  const { streams } = await findWorkFiles(workFolder, settings.container)
  const container = settings.container ?? 'mkv'
  const messages: string[] = []
  const program = runProgram({
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      ...streams.flatMap((stream) => ['-i', stream]),
      // The picture first, whichever file it is in.
      ...['v', 'a'].flatMap((type) => streams.flatMap((_, i) => ['-map', `${i}:${type}?`])),
      ...['-c', 'copy'],
      ...(container === 'mp4' ? ['-movflags', '+faststart'] : []),
      join(workFolder, `video.${container}`),
    ],
    log,
    onLine: (line) => messages.push(line),
  })
  return {
    result: program.finished.then((run) => ({ ...run, output: messages.join('\n') })),
    stop: program.stop,
  }
}
