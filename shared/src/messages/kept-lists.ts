import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { followSchema, followTimesSchema } from '@shared/facts/lists/follow'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { listReply } from './lists'
import { videoIdSchema } from './video-id'

const id = z.number().int().positive()
export const FOLDER_LENGTH = 100

const keptList = z.object({
  id,
  link: z.string(),
  title: z.string(),
  quality: qualityChoiceSchema,
  /** The name of its folder in the save folder. */
  folder: z.string(),
  /** In milliseconds. Null before the first time that Grabmux looked for new videos. */
  lookedAt: z.number().nullable(),
  /** The site did not show it any more then. */
  isGone: z.boolean(),
  /** How many new videos were found that are not saved yet. */
  found: z.number(),
  /** Null while only the user looks for new videos. */
  follow: followSchema.nullable(),
  /** In which collection its new videos are put when they are saved, or null. */
  collection: z.number().nullable(),
})
export type KeptList = z.infer<typeof keptList>

const lookReply = z.object({
  lists: z.array(keptList),
  /** Why it could not be read. What was known before stays. */
  failure: failureSchema.nullable(),
})
export type LookReply = z.infer<typeof lookReply>

const answer = z.array(keptList)

/** Playlists and channels that the user keeps, to get their new videos later. */
export const keptListRequests = {
  'kept:get': { input: z.undefined(), output: answer },
  /** Keeps the list that is open now. What it has now does not count as new later. */
  'kept:add': {
    input: z.strictObject({ link: z.string().max(4000), quality: qualityChoiceSchema }),
    output: answer,
  },
  'kept:change': {
    input: z.strictObject({
      id,
      quality: qualityChoiceSchema,
      folder: z.string().trim().min(1).max(FOLDER_LENGTH),
      /** When its new videos are saved by themselves, or null. */
      follow: followTimesSchema.nullable(),
      collection: id.nullable(),
    }),
    output: answer,
  },
  /** For a list whose new videos are saved by themselves. */
  'kept:pause': { input: z.strictObject({ id, isPaused: z.boolean() }), output: answer },
  /** The files stay. */
  'kept:remove': { input: z.strictObject({ id }), output: answer },
  /** Asks the site for new videos now, and saves them when the list does that by itself. */
  'kept:look': { input: z.strictObject({ id }), output: lookReply },
  'kept:stop': { input: z.undefined(), output: z.null() },
  /** The new videos that were found, without asking the site again. */
  'kept:show': { input: z.strictObject({ id }), output: listReply },
  /** Does not show these again, or none of those that were found. */
  'kept:skip': {
    input: z.strictObject({ id, videoIds: z.array(videoIdSchema).optional() }),
    output: answer,
  },
} as const
