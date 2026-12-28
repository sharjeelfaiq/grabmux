import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { runWatched } from '@shared/backend/common/run-watched'
import { openFile } from './file-formats'
import { errorText } from '@shared/backend/common/error-text'
import { checkFile } from './check-file'
import { type MergedVideo } from '@shared/backend/downloads/finish-video'
import { expectedOf } from './check-file'
import { secondsDone } from './ffmpeg-args'

interface NewFile {
  /** Its name in the job's folder. */
  name: string
  /** What FFmpeg does with the finished file. */
  args: string[]
  /** How it reads the file, if not as usual. */
  before?: string[]
  open?: (file: string) => string[]
  /** Hears how much is done, from 0 to 1, when that takes a while. */
  onDone?: (done: number) => void
}

/**
 * Lets FFmpeg make a changed copy of the finished file, and checks it. Answers with nothing if that
 * fails. The finished file stays, so nothing that goes wrong here costs the user the video.
 */
export async function remakeFile(
  { request, workFolder, merged, isStopped, onStart }: MergedVideo,
  { name, args, before = [], open = openFile, onDone }: NewFile,
): Promise<string | undefined> {
  const { programs, log } = request
  const output = join(workFolder, name)
  try {
    const program = runWatched({
      folder: workFolder,
      file: programs.ffmpeg.path,
      args: [
        ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
        ...(onDone ? ['-nostats', '-progress', 'pipe:1'] : []),
        ...[...before, ...open(merged), ...args, output],
      ],
      log,
      shouldLog: (_, source) => source === 'stderr',
      onLine: (line, source) => {
        const { durationSeconds } = request.video
        const seconds = source === 'stdout' ? secondsDone(line) : undefined
        if (seconds !== undefined && durationSeconds)
          onDone?.(Math.min(1, seconds / durationSeconds))
      },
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
