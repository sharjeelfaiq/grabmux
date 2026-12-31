import { z } from 'zod'
import { runProgram } from '@platform/run-program'
import { openFile } from './file-formats'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'

const time = z.coerce.number().optional().catch(undefined)
const probed = z.object({
  packets: z
    .array(
      z.object({
        ...{ codec_type: z.string().optional(), pts_time: time, dts_time: time },
        flags: z.string().default(''),
      }),
    )
    .default([]),
  streams: z
    .array(
      z.object({
        codec_name: z.string().optional(),
        pix_fmt: z.string().optional(),
        has_b_frames: z.number().default(0),
        bit_rate: time,
        width: z.number().default(0),
        height: z.number().default(0),
        avg_frame_rate: z.string().default(''),
      }),
    )
    .default([]),
  format: z.object({ start_time: z.coerce.number().catch(0) }).default({ start_time: 0 }),
})

/** What FFprobe says about the finished file. A long list of pictures stays out of the log. */
export async function probe(
  { request, merged, onStart }: MergedVideo,
  args: string[],
  isLong = false,
) {
  const lines: string[] = []
  const program = runProgram({
    file: request.programs.ffprobe.path,
    args: ['-v', 'error', ...args, '-of', 'json', ...openFile(merged)],
    timeLimitMs: 60_000,
    log: request.log,
    shouldLog: (_, source) => !isLong || source === 'stderr',
    onLine: (line, source) => {
      if (source === 'stdout') lines.push(line)
    },
  })
  onStart(program.stop)
  await program.finished
  const found = probed.parse(JSON.parse(lines.join('\n')))
  const pictures = found.packets.flatMap(({ pts_time, dts_time, flags }) =>
    pts_time === undefined
      ? []
      : [{ shown: pts_time, decoded: dts_time ?? pts_time, isFull: flags.startsWith('K') }],
  )
  return { ...found, pictures }
}

/** Only of its picture. */
export const OF_PICTURE = ['-select_streams', 'V:0']
