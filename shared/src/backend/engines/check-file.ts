import { dirname } from 'node:path'
import { z } from 'zod'
import { runProgram } from '@platform/run-program'
import { runWatched } from '@shared/backend/common/run-watched'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import { openFile } from './file-formats'
import type { JobLog } from '@platform/job-log'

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
  | { kind: 'damaged' }
  | { kind: 'no-video' }
  | { kind: 'no-audio' }
  | {
      kind: 'wrong-length'
      actualSeconds: number | null
      expectedSeconds: number
      /** Nothing is missing in it, so downloading it again would bring the same. */
      isWhole?: true
    }

const MAX_MISSING_SECONDS = 1
/** Many sites say 43 seconds when it is 43.9, and the last picture stays a moment longer. */
const MAX_EXTRA_SECONDS = 2

/** Whether a file is as long as the site says, as exactly as sites say it. */
export const fitsLength = (seconds: number, stated: number): boolean =>
  seconds >= stated - MAX_MISSING_SECONDS && seconds <= stated + MAX_EXTRA_SECONDS

function findProblem(probe: unknown, expected: Expected): FileProblem | undefined {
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
    if (actual === null || !fitsLength(actual, expected.durationSeconds)) {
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
      ...openFile(file),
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

/** FFmpeg also reports odd time stamps, which play normally. */
export const HARMLESS = /non.monoton/i

/** Reads streams from start to end, without decoding them, to find damaged places. */
export async function isDamagedInside(
  ffmpeg: string,
  files: readonly string[],
  log?: JobLog,
  onStart?: (stop: () => Promise<void>) => void,
): Promise<boolean> {
  for (const file of files) {
    let hasError = false
    const program = runWatched({
      folder: dirname(file),
      file: ffmpeg,
      args: [
        ...['-nostdin', '-hide_banner', '-v', 'error', ...openFile(file)],
        ...['-map', '0', '-c', 'copy', '-f', 'null', '-'],
      ],
      log,
      onLine: (line) => (hasError ||= !HARMLESS.test(line)),
    })
    onStart?.(program.stop)
    const { code, reason } = await program.finished
    if (reason !== 'exited') return false
    if (code !== 0 || hasError) return true
  }
  return false
}

export const expectedOf = ({ settings, video }: DownloadRequest): Expected => ({
  ...settings.expects,
  durationSeconds: video.durationSeconds,
})
