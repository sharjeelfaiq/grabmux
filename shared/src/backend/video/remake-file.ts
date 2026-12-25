import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { runProgram } from '@platform/run-program'
import type { RunOptions } from '../running'
import { errorText } from '../error-text'
import { checkFile } from './check-file'
import { expectedOf, type MergedVideo } from './finish-video'

/** Copies everything but a cover that is already there, from before the download was stopped. */
export const COPY_ALL = ['-map', '0:V?', '-map', '0:a?', '-map', '0:s?', '-c', 'copy']

interface NewFile {
  /** Its name in the job's folder. */
  name: string
  /** What FFmpeg does with the finished file. */
  args: string[]
  onLine?: RunOptions['onLine']
}

/**
 * Lets FFmpeg make a changed copy of the finished file, and checks it. Answers with nothing if that
 * fails. The finished file stays, so nothing that goes wrong here costs the user the video.
 */
export async function remakeFile(
  { request, workFolder, merged, isStopped, onStart }: MergedVideo,
  { name, args, onLine }: NewFile,
): Promise<string | undefined> {
  const { programs, log } = request
  const output = join(workFolder, name)
  try {
    const program = runProgram({
      file: programs.ffmpeg.path,
      args: ['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-i', merged, ...args, output],
      log,
      shouldLog: (_, source) => source === 'stderr',
      onLine,
    })
    onStart(program.stop)
    const { code } = await program.finished
    if (code === 0 && !isStopped()) {
      const problem = await checkFile(
        programs.ffprobe.path,
        output,
        expectedOf(request),
        log,
        onStart,
      )
      if (!problem && !isStopped()) return output
    }
  } catch (error) {
    log?.write(`${name}: ${errorText(error)}`)
  }
  await rm(output, { force: true, maxRetries: 3 }).catch(() => undefined)
  return undefined
}
