import { z } from 'zod'
import { videoIdSchema } from '@shared/messages/video-id'

// Streams and premieres that have not started yet, see backend/live/planned-streams.ts.

/** What YouTube says about one of them. */
export const plannedFactsSchema = z.strictObject({
  videoId: videoIdSchema,
  title: z.string().max(500),
  /** In milliseconds. */
  startsAt: z.number(),
  /** It is a finished video that is shown to everyone at the same time first. */
  isPremiere: z.boolean(),
})
export type PlannedFacts = z.infer<typeof plannedFactsSchema>

export const plannedSchema = z.object({
  ...plannedFactsSchema.shape,
  /** 'late' when it was due and is not there yet. After 'over', nobody looks again. */
  phase: z.enum(['waiting', 'late', 'over']),
  /** Why it is over: Grabmux could not look at that time, it has ended, or it never started. */
  end: z.enum(['missed', 'ended', 'not-started', 'failed']).optional(),
  /** What stood in the way last. */
  message: z.string().optional(),
})
export type Planned = z.infer<typeof plannedSchema>

/** More would ask YouTube too often. */
export const MAX_PLANNED = 10
