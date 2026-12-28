import { z } from 'zod'

/** When a recording ends by itself, if the stream has not ended before. */
export const recordingLimitSchema = z.union([
  z.strictObject({ minutes: z.int().positive().max(1440) }),
  // Counted as the app shows sizes, so of 1024 kilobytes.
  z.strictObject({ megabytes: z.int().positive().max(1_000_000) }),
])
export type RecordingLimit = z.infer<typeof recordingLimitSchema>
