import { z } from 'zod'

/** With more new videos than this, Grabmux asks the user which ones to save. */
export const MOST_AT_ONCE = 10

/** All followed lists together save no more than this without the user. */
export const MOST_A_DAY = 30
export const MOST_GB_A_DAY = 20

export const followTimesSchema = z.strictObject({
  every: z.enum(['day', 'week']),
  /** On the clock of the device, such as "18:00". */
  at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
})
export type FollowTimes = z.infer<typeof followTimesSchema>

export const followSchema = z.object({
  ...followTimesSchema.shape,
  isPaused: z.boolean(),
  /** In milliseconds. */
  nextAt: z.number(),
  /**
   * Why nothing goes on by itself, or not at its time: the site asked for proof, there are too many new
   * videos, the limit of the day is reached, there was no suitable connection, or the list could not
   * be read.
   */
  waits: z.enum(['bot-check', 'too-many', 'day-limit', 'connection', 'not-read']).nullable(),
  /** False until Grabmux knows which videos are old. */
  hasBegun: z.boolean(),
})
/** How the new videos of a list that the user keeps are saved by themselves. */
export type Follow = z.infer<typeof followSchema>
