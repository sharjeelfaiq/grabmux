import { z } from 'zod'
import { failureSchema } from '../failures'
import { CHANNEL_TABS } from '../list-link'

const listEntry = z.object({
  /** The name of the video in Grabmux, see sites.ts. */
  id: z.string(),
  /** Missing when the site does not show it any more. */
  title: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  thumbnailUrl: z.string().nullable(),
  /** Why it cannot be saved, as far as the list tells. */
  problem: failureSchema.shape.kind.nullable(),
  /** The link of a playlist, for one that stands in a channel in place of a video. */
  playlist: z.string().nullable(),
})
export type ListEntry = z.infer<typeof listEntry>

const listPart = z.object({
  /** Those that were not told before. */
  entries: z.array(listEntry),
  /** Nothing comes after them. */
  isComplete: z.boolean(),
  /** The list could not be read to its end. */
  isCutOff: z.boolean(),
})
export type ListPart = z.infer<typeof listPart>

const listReply = z.discriminatedUnion('status', [
  listPart.extend({
    status: z.literal('ok'),
    title: z.string(),
    owner: z.string().nullable(),
    /** How many videos the site names. */
    count: z.number().nullable(),
  }),
  z.object({ status: z.literal('rejected'), message: z.string() }),
  /** The channel does not have this part. */
  z.object({ status: z.literal('no-tab') }),
  z.object({ status: z.literal('failed'), failure: failureSchema }),
  /** Another list was opened, or this one was closed. */
  z.object({ status: z.literal('replaced') }),
])
export type ListReply = z.infer<typeof listReply>

export const listRequests = {
  /** Reads a list of videos, and answers with the first of them. Only one list is open at a time. */
  'list:open': { input: z.strictObject({ link: z.string().max(4000) }), output: listReply },
  /** Which other parts than the videos a channel has. */
  'list:tabs': {
    input: z.strictObject({ link: z.string().max(4000) }),
    output: z.array(z.enum(CHANNEL_TABS)),
  },
  /** Waits for the next videos of the open list, after so many. */
  'list:more': {
    input: z.strictObject({ from: z.number().int().nonnegative() }),
    output: listPart,
  },
  /** Whether so much fits into the save folder. Answers with what is wrong. */
  'list:space': {
    input: z.strictObject({ bytes: z.number().nonnegative() }),
    output: z.string().nullable(),
  },
  'list:close': { input: z.undefined(), output: z.null() },
} as const
