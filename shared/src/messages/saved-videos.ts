import { z } from 'zod'
import { qualityChoiceSchema } from '../quality'
import { videoIdSchema } from '../sites'

const historyId = z.number().int().positive()
const historyList = z.array(
  z.object({
    id: historyId,
    videoId: z.string(),
    title: z.string(),
    quality: qualityChoiceSchema,
    file: z.string(),
    /** In milliseconds. */
    finishedAt: z.number(),
    /** The file is not where it was saved. */
    isMissing: z.boolean(),
  }),
)
export type HistoryList = z.infer<typeof historyList>

export const savedVideoRequests = {
  /** Saved videos, newest first. */
  'history:get': { input: z.undefined(), output: historyList },
  /** Answers with a problem or null. */
  'history:open': {
    input: z.strictObject({ id: historyId, action: z.enum(['open', 'show']) }),
    output: z.string().nullable(),
  },
  /** These two change only the list. No video is deleted. */
  'history:remove': { input: z.strictObject({ id: historyId }), output: historyList },
  'history:clear': { input: z.undefined(), output: historyList },
  /** Brings back what these two took out, until 'removed:forget'. */
  'history:restore': { input: z.undefined(), output: historyList },
  /** The user does not want back what was taken out of this list. */
  'removed:forget': {
    input: z.strictObject({ from: z.enum(['history', 'queue']) }),
    output: z.null(),
  },
  /** The saved small picture of a video in the queue or the history, as an address. */
  'picture:get': {
    input: z.strictObject({ videoId: videoIdSchema }),
    output: z.string().nullable(),
  },
} as const
