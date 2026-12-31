import { z } from 'zod'
import { MOST_LETTERS } from '@shared/facts/search/search'

const state = z.object({
  /** How many saved videos have a text here, and how many bytes all of them take up. */
  videos: z.number(),
  bytes: z.number(),
  /** Those that a copy for another device can take along. */
  copy: z.object({ videos: z.number(), bytes: z.number() }),
  /** Saved videos whose text could be added, and how often their sites are asked for that. */
  missing: z.number(),
  requests: z.number(),
  /** While texts are added to those. */
  adding: z.object({ done: z.number(), all: z.number() }).nullable(),
  /** Why it ended before the last one. */
  problem: z.string().nullable(),
})
export type KeptTextsState = z.infer<typeof state>

const place = z.object({
  /** The number of the saved video. The same video can be saved twice. */
  id: z.number(),
  /** When it is said in the video. */
  seconds: z.number(),
  /** The same place in the saved file. Null if nobody knows how that one was cut. */
  at: z.object({ index: z.number(), seconds: z.number() }).nullable(),
  /** The words with some of what is said around them. */
  text: z.string(),
})
export type TextPlace = z.infer<typeof place>

const match = z.object({
  id: z.number(),
  /** From automatic captions, which can be wrong. */
  isAutomatic: z.boolean(),
  /** The first places in this video, and the number of the others. */
  places: z.array(place).min(1),
  more: z.number(),
})
export type TextMatch = z.infer<typeof match>

const below = z.object({
  id: z.number(),
  /** The words with some of what stands around them, in one line. */
  text: z.string(),
})
export type BelowMatch = z.infer<typeof below>

/** What is said in the saved videos, and the words below them. It stays on this device. */
export const keptTextRequests = {
  'texts:find': {
    input: z.strictObject({ words: z.string().max(MOST_LETTERS) }),
    output: z.array(match),
  },
  /** In the words that stand below them on their sites. */
  'texts:find-below': {
    input: z.strictObject({ words: z.string().max(MOST_LETTERS) }),
    output: z.array(below),
  },
  'texts:state': { input: z.undefined(), output: state },
  /** Asks the sites for the texts of videos that were saved before. */
  'texts:add': { input: z.undefined(), output: state },
  'texts:stop': { input: z.undefined(), output: state },
  'texts:delete': { input: z.undefined(), output: state },
} as const
