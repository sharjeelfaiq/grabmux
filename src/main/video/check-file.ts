import { z } from 'zod'
import { runProgram } from '../process/run-program'
import type { JobLog } from '../process/job-log'

const probeSchema = z.object({
  streams: z
    .array(
      z.object({
        codec_type: z.string().optional(),
        disposition: z.object({ attached_pic: z.number() }).partial().optional(),
      }),
    )
    .default([]),
  format: z.object({ duration: z.coerce.number() }).partial().default({}),
})

export interface Expected {
  video: boolean
  audio: boolean
  /** Length of the original, or null if YouTube did not give one. */
  durationSeconds: number | null
}

export type FileProblem =
  | { kind: 'unreadable' }
  | { kind: 'no-video' }
  | { kind: 'no-audio' }
  | { kind: 'wrong-length'; actualSeconds: number | null; expectedSeconds: number }

const MAX_DIFFERENCE_SECONDS = 1

export function findProblem(probe: unknown, expected: Expected): FileProblem | undefined {
  const parsed = probeSchema.safeParse(probe)
  if (!parsed.success || parsed.data.streams.length === 0) return { kind: 'unreadable' }
  const { streams, format } = parsed.data

  // A cover picture is listed as video but is not one.
  const isVideo = (stream: (typeof streams)[number]) =>
    stream.codec_type === 'video' && !stream.disposition?.attached_pic
  if (expected.video && !streams.some(isVideo)) return { kind: 'no-video' }
  if (expected.audio && !streams.some((stream) => stream.codec_type === 'audio')) {
    return { kind: 'no-audio' }
  }

  if (expected.durationSeconds !== null) {
    const actual = format.duration ?? null
    if (actual === null || Math.abs(actual - expected.durationSeconds) > MAX_DIFFERENCE_SECONDS) {
      return {
        kind: 'wrong-length',
        actualSeconds: actual,
        expectedSeconds: expected.durationSeconds,
      }
    }
  }
  return undefined
}

/** Asks FFprobe whether a finished file is complete. */
export async function checkFile(
  ffprobe: string,
  file: string,
  expected: Expected,
  log?: JobLog,
  onStart?: (stop: () => Promise<void>) => void,
): Promise<FileProblem | undefined> {
  const lines: string[] = []
  const program = runProgram({
    file: ffprobe,
    args: [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type:stream_disposition=attached_pic:format=duration',
      '-of',
      'json',
      '-i',
      file,
    ],
    timeLimitMs: 60_000,
    log,
    onLine: (line, source) => {
      if (source === 'stdout') lines.push(line)
    },
  })
  onStart?.(program.stop)
  const { code } = await program.finished
  if (code !== 0) return { kind: 'unreadable' }
  try {
    return findProblem(JSON.parse(lines.join('\n')), expected)
  } catch {
    return { kind: 'unreadable' }
  }
}
