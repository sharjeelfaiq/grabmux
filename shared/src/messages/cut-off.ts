import { z } from 'zod'

/** Work that was cut off, because Grabmux did not end in the usual way. */
export const cutOffSchema = z.object({
  /** When Grabmux was there for the last time, in milliseconds. */
  at: z.number(),
  /** Only Android tells it. */
  by: z.enum(['system', 'crash', 'unknown']),
  /** The downloads of the queue that were running or started. */
  items: z.array(z.number()),
  /** What was being saved without the queue. */
  single: z.object({ videoId: z.string(), isLive: z.boolean() }).nullable(),
})
export type CutOff = z.infer<typeof cutOffSchema>
