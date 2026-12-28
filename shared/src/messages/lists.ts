import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { CHANNEL_TABS } from '@shared/facts/lists/list-link'
import { videoIdSchema } from './video-id'

export const listEntry = z.object({
  /** The name of the video in Grabmux, see sites.ts. */
  id: z.string(),
  /** Missing when the site does not show it any more. */
  title: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  /** The day like "2026-12-25". A list tells older ones only roughly. */
  publishedOn: z.string().nullable(),
  thumbnailUrl: z.string().nullable(),
  /** Why it cannot be saved, as far as the list tells. */
  problem: failureSchema.shape.kind.nullable(),
  /** The link of a playlist or a channel that stands there in place of a video. */
  list: z.string().nullable(),
  /** Who published it, as far as the list tells. */
  channel: z.string().nullable(),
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

export const listReply = z.discriminatedUnion('status', [
  listPart.extend({
    status: z.literal('ok'),
    title: z.string(),
    owner: z.string().nullable(),
    /** Its songs are numbered in this order. */
    isAlbum: z.literal(true).optional(),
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

const listVideoReply = z.object({
  publishedOn: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  /** Why no other video should be asked for now. */
  stop: failureSchema.nullable(),
})
export type ListVideoReply = z.infer<typeof listVideoReply>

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
  /** Reads what the list did not tell about one of its videos. */
  'list:read-video': {
    input: z.strictObject({ id: videoIdSchema }),
    output: listVideoReply,
  },
  /** Whether so much fits into the save folder. Answers with what is wrong. */
  'list:space': {
    input: z.strictObject({ bytes: z.number().nonnegative() }),
    output: z.string().nullable(),
  },
  'list:close': { input: z.undefined(), output: z.null() },
} as const
