import { z } from 'zod'
import { subtitleTrackSchema } from '@shared/facts/text/subtitles'
import { videoTextSchema } from '@shared/facts/text/video-text'
import { videoIdSchema } from './video-id'

const language = z.string().regex(/^\w[\w-]{0,63}$/)

const reply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), text: videoTextSchema }),
  /** The video has no subtitles. */
  z.object({ status: z.literal('none') }),
  z.object({
    status: z.literal('failed'),
    message: z.string(),
    /** The languages of the video, if only the text of this one is missing. */
    others: z
      .object({ tracks: z.array(subtitleTrackSchema), track: subtitleTrackSchema })
      .optional(),
  }),
  /** Another text was wanted meanwhile, or none any more. */
  z.object({ status: z.literal('stopped') }),
])
export type VideoTextReply = z.infer<typeof reply>

const wanted = z.strictObject({
  videoId: videoIdSchema,
  language,
  /** Only the paragraphs with these words. */
  words: z.string().max(200),
})
/** "closed" means that the user has closed the picker. */
const outcome = z.enum(['done', 'closed', 'failed'])
export type TextOutcome = z.infer<typeof outcome>

/** What is said in a video, to read it without playing it. The page gets it, and it goes nowhere else. */
export const videoTextRequests = {
  /** Without a language, the one from Settings or the one that is spoken. */
  'text:get': {
    input: z.strictObject({ videoId: videoIdSchema, language: language.optional() }),
    output: reply,
  },
  'text:stop': { input: z.undefined(), output: z.null() },
  'text:copy': { input: wanted, output: outcome },
  'text:save': { input: wanted, output: outcome },
} as const
