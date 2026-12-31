import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { saidLineSchema, savedTrackSchema } from '@shared/facts/text/said-lines'
import { fileCutsSchema } from '@shared/facts/parts/place-in-file'
import { videoIdSchema } from './video-id'

const historyId = z.number().int().positive()
/** One or several, as many as a history can have. */
const historyIds = z.array(historyId).min(1).max(100_000)
/** One of the files of a saved video, by its number. */
const savedFile = { id: historyId, index: z.number().int().min(0).max(100_000) }
/** Where the user stopped watching a long video or listening to it. */
export const placeSchema = z.strictObject({
  /** Which of its files, if it was split. */
  index: z.number().int().min(0).max(100_000),
  seconds: z.number().int().min(0).max(1e9),
})

const historyList = z.array(
  z.object({
    id: historyId,
    videoId: z.string(),
    title: z.string(),
    /** Only if the user has changed the title. */
    siteTitle: z.string().optional(),
    quality: qualityChoiceSchema,
    file: z.string(),
    /** In milliseconds. */
    finishedAt: z.number(),
    /** Null for videos that an older version saved. */
    durationSeconds: z.number().nullable(),
    /** The size of the file. Null when it is not where it was saved. */
    bytes: z.number().nullable(),
    /** One for each chapter, if the video was split. The size above is that of all together. */
    files: z
      .array(z.object({ title: z.string(), file: z.string(), bytes: z.number().nullable() }))
      .optional(),
    /** The numbers of its collections. */
    collections: z.array(z.number()).optional(),
    place: placeSchema.optional(),
    /** Which pieces of the video each file has. Older ones do not say it. */
    cuts: fileCutsSchema.optional(),
  }),
)
export type HistoryList = z.infer<typeof historyList>

const rememberedList = z.array(
  z.object({
    videoId: z.string(),
    quality: qualityChoiceSchema,
    file: z.string(),
    /** In milliseconds. */
    finishedAt: z.number(),
    /** The size of the file. Null when it is not where it was saved. */
    bytes: z.number().nullable(),
  }),
)
export type RememberedList = z.infer<typeof rememberedList>

const failedList = z.array(
  z.object({
    id: historyId,
    videoId: z.string(),
    title: z.string(),
    quality: qualityChoiceSchema,
    failure: failureSchema.shape.kind,
    /** Null if the log is not there any more. */
    log: failureSchema.shape.log,
    /** In milliseconds. */
    failedAt: z.number(),
  }),
)
export type FailedList = z.infer<typeof failedList>

/** "drag" is only for Windows, while the user drags a file out of the window. */
const openActionSchema = z.enum(['open', 'show', 'drag'])
export type OpenAction = z.infer<typeof openActionSchema>

export const savedVideoRequests = {
  /** Saved videos, newest first. */
  'history:get': { input: z.undefined(), output: historyList },
  /** Answers with a problem or null. */
  'history:open': {
    input: z.strictObject({
      id: historyId,
      action: openActionSchema,
      /** Which of several files. Without it, the first one that is still there. */
      index: z.number().int().min(0).optional(),
    }),
    output: z.string().nullable(),
  },
  /** Remembers this place for the next time, or none. */
  'history:place': {
    input: z.strictObject({ id: historyId, place: placeSchema.nullable() }),
    output: z.null(),
  },
  /** The subtitles that Grabmux saved with a video, in its file or beside it. */
  'subtitles:saved': { input: z.strictObject(savedFile), output: z.array(savedTrackSchema) },
  /** What they say, and when. Null if they cannot be read. */
  'subtitles:lines': {
    input: z.strictObject({ ...savedFile, track: savedTrackSchema.shape.id }),
    output: z.array(saidLineSchema).nullable(),
  },
  /** Saved videos that the user took out of the history. */
  'remembered:get': { input: z.undefined(), output: rememberedList },
  /** Answers with a problem or null. */
  'remembered:open': {
    input: z.strictObject({ videoId: videoIdSchema, action: openActionSchema }),
    output: z.string().nullable(),
  },
  /** Forgets them. The history and the videos stay. */
  'remembered:clear': { input: z.undefined(), output: rememberedList },
  /** Downloads that failed for good, newest first. A video that is saved later is not in it. */
  'failed:get': { input: z.undefined(), output: failedList },
  'failed:remove': { input: z.strictObject({ ids: historyIds }), output: failedList },
  /** How many of them the user could try once more, because there is a newer download engine now. */
  'failed:count-again': { input: z.undefined(), output: z.number() },
  /** What the user has answered to that. */
  'failed:try-again': { input: z.strictObject({ isWanted: z.boolean() }), output: z.null() },
  /** Saves it with the same choices through the queue. False if it is not in the list any more. */
  'failed:retry': { input: z.strictObject({ id: historyId }), output: z.boolean() },
  /** Deletes the files of videos, and takes these out of the list. Answers with those that stay, and why. */
  'history:delete-files': {
    input: z.strictObject({ ids: historyIds }),
    output: z.array(z.object({ id: historyId, problem: z.string() })),
  },
  /** Shows the files of several in their folders, or drags them all. Answers with a problem or null. */
  'history:open-several': {
    input: z.strictObject({ ids: historyIds, action: z.enum(['show', 'drag']) }),
    output: z.string().nullable(),
  },
  /**
   * Changes the name of a video and of its files, or nothing. An empty one brings back the title of the site.
   * Answers with a problem or null.
   */
  'history:rename': {
    input: z.strictObject({ id: historyId, name: z.string().max(MAX_VIDEO_NAME) }),
    output: z.string().nullable(),
  },
  /** These two change only the list. No video is deleted. Clearing also takes out the failed ones. */
  'history:remove': { input: z.strictObject({ ids: historyIds }), output: historyList },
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
