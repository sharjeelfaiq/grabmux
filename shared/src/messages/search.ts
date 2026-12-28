import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { MOST_LETTERS } from '@shared/facts/search/search'
import { listEntry } from './lists'

const searchReply = z.discriminatedUnion('status', [
  /** Without any entry, nothing comes after those that were told before. */
  z.object({ status: z.literal('ok'), entries: z.array(listEntry) }),
  z.object({ status: z.literal('failed'), failure: failureSchema }),
  /** Something else is searched for, or nothing any more. */
  z.object({ status: z.literal('replaced') }),
])
export type SearchReply = z.infer<typeof searchReply>

export const searchRequests = {
  /** Sends the words to YouTube, and answers with the next results after so many. */
  'search:start': {
    input: z.strictObject({
      words: z.string().trim().min(1).max(MOST_LETTERS),
      from: z.number().int().nonnegative().max(1000),
    }),
    output: searchReply,
  },
  'search:stop': { input: z.undefined(), output: z.null() },
} as const
