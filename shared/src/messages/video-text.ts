import { z } from 'zod'
import { subtitleTrackSchema } from '@shared/facts/text/subtitles'
import { videoTextSchema } from '@shared/facts/text/video-text'
import { LONGEST_ADDRESS } from '@shared/facts/text/description'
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
  /** Without it, only the words below the video. */
  language: language.optional(),
  /** Only the paragraphs with these words, and the words below the video if they have them. */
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
  /** The words below the video, or '' if they say no more than its title. No site is asked. */
  'text:below': { input: z.strictObject({ videoId: videoIdSchema }), output: z.string() },
  /** Opens a link in them, after a question of the system. Answers with a problem or null. */
  'text:open-link': {
    input: z.strictObject({ address: z.string().max(LONGEST_ADDRESS) }),
    output: z.string().nullable(),
  },
  'text:stop': { input: z.undefined(), output: z.null() },
  'text:copy': { input: wanted, output: outcome },
  'text:save': { input: wanted, output: outcome },
} as const
