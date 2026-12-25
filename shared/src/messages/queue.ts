import { z } from 'zod'
import { failureSchema } from '../failures'
import { qualityChoiceSchema } from '../quality'
import { SITE_IDS } from '../sites'
import { videoIdSchema } from './video-id'
import { subtitleChoiceSchema } from '../subtitles'
import { MAX_LINKS } from '../video-link'
import { downloadChoice, jobId, savedNotes } from './downloads'
import { videoSchema } from './videos'

/** More would keep the app busy for days. */
export const MAX_FROM_LIST = 1000

const queueId = z.number().int().positive()
const queueState = z.object({
  /** In the order in which they are downloaded. */
  items: z.array(
    z.object({
      id: queueId,
      videoId: z.string(),
      title: z.string(),
      quality: qualityChoiceSchema,
      state: z.enum(['waiting', 'running', 'failed', 'done']),
      failure: failureSchema.shape.kind.nullable(),
      /** Waits, and is saved without another press. */
      isStarted: z.boolean(),
      /** Names the log of a failure since the app was opened. */
      log: failureSchema.shape.log,
      /** Names the download in progress reports, once it has started. */
      jobId: jobId.nullable(),
      subtitles: subtitleChoiceSchema.optional(),
      /** Languages that could not be saved with the video. */
      missingSubtitles: z.array(z.string()),
      /** It was saved in a low quality, and YouTube may have held back a better one. */
      isHeldBack: z.boolean(),
      notes: savedNotes,
    }),
  ),
  isRunning: z.boolean(),
  /**
   * Set while started downloads wait for a connection that costs no data, and none is running. The
   * user can still allow the first one of them.
   */
  hold: z
    .object({
      message: z.string(),
      id: queueId,
      /** What it takes up, as far as that is known. */
      bytes: z.number().nullable(),
      canAllow: z.boolean(),
    })
    .nullable(),
  /** Sites that refused since the queue was started. Their videos wait, and the others go on. */
  blocked: z.array(
    z.object({ site: z.enum(SITE_IDS), failure: failureSchema, message: z.string() }),
  ),
  /** Why the queue stopped before its end. Null while it runs and after a normal end. */
  stop: z.object({ failure: failureSchema, message: z.string() }).nullable(),
})
export type QueueState = z.infer<typeof queueState>

const queueAddReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), queue: queueState }),
  z.object({ ok: z.literal(false), message: z.string() }),
])
export type QueueAddReply = z.infer<typeof queueAddReply>

const queueAddLinksReply = z.object({
  queue: queueState,
  added: z.number(),
  /** How many were in the queue already. */
  repeated: z.number(),
})
export type QueueAddLinksReply = z.infer<typeof queueAddLinksReply>

const queueSaveReply = z.object({
  queue: queueState,
  /** 'waiting' behind another download. 'present' when it was started before this request. */
  outcome: z.enum(['started', 'waiting', 'present']),
})
export type QueueSaveReply = z.infer<typeof queueSaveReply>

const queueChangeReply = z.object({
  queue: queueState,
  /** False when it is being saved now, or is not there any more. */
  isChanged: z.boolean(),
})
export type QueueChangeReply = z.infer<typeof queueChangeReply>

export const queueRequests = {
  'queue:get': { input: z.undefined(), output: queueState },
  /** Adds the video whose details were read last. */
  'queue:add': { input: downloadChoice, output: queueAddReply },
  /** Adds the chosen videos of a post that was read, with one quality. Saves them at once if asked. */
  'queue:add-post': {
    input: z.strictObject({
      videoIds: z.array(videoIdSchema).min(1).max(MAX_LINKS),
      quality: qualityChoiceSchema,
      start: z.boolean(),
    }),
    output: queueAddReply,
  },
  /**
   * Adds videos that were not read yet, with the quality and format from Settings. A video
   * that already waits in the queue is not added again.
   */
  'queue:add-links': {
    input: z.strictObject({ links: z.array(z.string().max(200)).min(1).max(MAX_LINKS) }),
    output: queueAddLinksReply,
  },
  /** The same for the chosen videos of a list, whose titles are known already. */
  'queue:add-list': {
    input: z.strictObject({
      videos: z
        .array(z.strictObject({ id: videoIdSchema, title: z.string().max(500) }))
        .min(1)
        .max(MAX_FROM_LIST),
    }),
    output: queueAddLinksReply,
  },
  /** Downloads one that waits, although the connection can cost data. */
  'queue:allow-data': { input: z.strictObject({ id: queueId }), output: queueState },
  /**
   * Saves one video that may still be being read, with the quality and format from Settings.
   * Other videos that wait and were not started by the user keep waiting.
   */
  'queue:save-link': {
    input: z.strictObject({ link: z.string().max(200) }),
    output: queueSaveReply,
  },
  /** Starts the waiting downloads, or goes on after the queue stopped. */
  'queue:start': { input: z.undefined(), output: queueState },
  /** Changes places with the waiting download before or after it. */
  'queue:move': {
    input: z.strictObject({ id: queueId, to: z.enum(['up', 'down']) }),
    output: queueState,
  },
  /** What is known about a video in the queue. Null when it was not read since the app was opened. */
  'queue:video': { input: z.strictObject({ id: queueId }), output: videoSchema.nullable() },
  /** Changes what is saved of one that waits or failed, or of all that wait. */
  'queue:change': {
    input: z.strictObject({
      id: queueId.nullable(),
      quality: qualityChoiceSchema,
      /** Those of all videos stay as they are. */
      subtitles: subtitleChoiceSchema.optional(),
    }),
    output: queueChangeReply,
  },
  /** Brings back what was taken out, until 'removed:forget'. */
  'queue:restore': { input: z.undefined(), output: queueState },
  /** Takes out a download that is not running. */
  'queue:remove': { input: z.strictObject({ id: queueId }), output: queueState },
  /**
   * Lets a failed download wait again with the same choices. It starts at once if nothing
   * else is waiting.
   */
  'queue:retry': { input: z.strictObject({ id: queueId }), output: queueState },
  /** Stops the running download and takes it out. The queue goes on with the next one. */
  'queue:cancel': {
    input: z.strictObject({ id: queueId, keepPartialFiles: z.boolean() }),
    output: queueState,
  },
} as const
