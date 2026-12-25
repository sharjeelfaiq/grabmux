import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { runProgram } from '@platform/run-program'
import { errorText } from '../error-text'
import { checkFile } from './check-file'
import { expectedOf, type MergedVideo } from './finish-video'

/**
 * Makes an MP3 of the finished sound, because the user asked for one. Answers with nothing if that
 * fails. The original stays, so nothing that goes wrong here costs the user the sound.
 */
export async function convertToMp3(video: MergedVideo, kbps: number): Promise<string | undefined> {
  const { request, workFolder, isStopped } = video
  const output = join(workFolder, 'converted.mp3')
  try {
    if ((await convert(video, kbps, output)) && !isStopped()) return output
  } catch (error) {
    request.log?.write(`MP3: ${errorText(error)}`)
  }
  await rm(output, { force: true, maxRetries: 3 }).catch(() => undefined)
  return undefined
}

async function convert(
  { request, merged, onStart }: MergedVideo,
  kbps: number,
  output: string,
): Promise<boolean> {
  const { programs, log, onConverting, video } = request
  onConverting?.(0)
  const program = runProgram({
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-nostats', '-progress', 'pipe:1', '-y'],
      ...['-i', merged, '-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`],
      output,
    ],
    log,
    shouldLog: (_, source) => source === 'stderr',
    onLine: (line, source) => {
      const done = source === 'stdout' && /^out_time_us=(\d+)$/.exec(line)?.[1]
      if (done && video.durationSeconds) {
        onConverting?.(Math.min(1, Number(done) / 1_000_000 / video.durationSeconds))
      }
    },
  })
  onStart(program.stop)
  const { code } = await program.finished
  if (code !== 0) return false
  return !(await checkFile(programs.ffprobe.path, output, expectedOf(request), log, onStart))
}
