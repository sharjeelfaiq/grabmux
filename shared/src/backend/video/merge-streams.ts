import { basename, join } from 'node:path'
import { runProgram } from '@platform/run-program'
import { openFile } from '../engines/file-formats'
import { argsForEnding } from './ffmpeg-args'
import { findWorkFiles, type FetchOptions, type FetchRun } from './fetch-streams'
import { readPlan } from './stream-plan'

/** Joins streams that were downloaded before. Copies them without re-encoding. */
export async function mergeStreams(
  options: Pick<FetchOptions, 'programs' | 'settings' | 'workFolder' | 'log'>,
): Promise<FetchRun> {
  const { programs, settings, workFolder, log } = options
  const { streams } = await findWorkFiles(workFolder, settings)
  // In the order in which they were chosen, so that each language gets its own name.
  const order = ((await readPlan(workFolder)) ?? []).map(({ id }) => id)
  const placeOf = (file: string) =>
    order.indexOf(/^video\.f([^.]+)\./.exec(basename(file))?.[1] ?? '')
  streams.sort((a, b) => placeOf(a) - placeOf(b))
  const container = settings.container ?? 'mkv'
  const messages: string[] = []
  const program = runProgram({
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      ...streams.flatMap(openFile),
      // The picture first, whichever file it is in.
      ...['v', 'a'].flatMap((type) => streams.flatMap((_, i) => ['-map', `${i}:${type}?`])),
      ...['-c', 'copy'],
      ...argsForEnding(`.${container}`),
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
