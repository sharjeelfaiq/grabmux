import { z } from 'zod'
import { runProgram } from '@platform/run-program'
import { openFile } from './file-formats'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'

const time = z.coerce.number().optional().catch(undefined)
const probed = z.object({
  packets: z
    .array(z.object({ codec_type: z.string().optional(), pts_time: time, dts_time: time }))
    .default([]),
  streams: z
    .array(
      z.object({
        codec_name: z.string().optional(),
        bit_rate: time,
        width: z.number().default(0),
        height: z.number().default(0),
        avg_frame_rate: z.string().default(''),
      }),
    )
    .default([]),
})

/** What FFprobe says about the finished file. */
export async function probe({ request, merged, onStart }: MergedVideo, args: string[]) {
  const lines: string[] = []
  const program = runProgram({
    file: request.programs.ffprobe.path,
    args: ['-v', 'error', ...args, '-of', 'json', ...openFile(merged)],
    timeLimitMs: 60_000,
    log: request.log,
    onLine: (line, source) => {
      if (source === 'stdout') lines.push(line)
    },
  })
  onStart(program.stop)
  await program.finished
  return probed.parse(JSON.parse(lines.join('\n')))
}

/** Only of its picture. */
export const OF_PICTURE = ['-select_streams', 'V:0']
