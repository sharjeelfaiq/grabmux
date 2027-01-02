import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { MAX_PARTS, partSchema } from '@shared/facts/parts/part'
import { plannedFactsSchema, plannedSchema } from '@shared/facts/live/planned'
import { cutOffSchema } from './cut-off'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { siteSchema } from '@shared/facts/sites/site-schema'
import { videoIdSchema } from './video-id'
import { subtitleChoiceSchema } from '@shared/facts/text/subtitles'
import { MAX_LINKS } from '@shared/facts/sites/video-link'
import { downloadChoice, jobId, savedNotes } from './downloads'
import { videoSchema } from './videos'

/** More would keep the app busy for days. */
export const MAX_FROM_LIST = 1000

/** For videos that were not read yet. Missing for those from Settings, and null for none. */
const usualSubtitles = subtitleChoiceSchema.nullish()

const queueId = z.number().int().positive()
/** A video of the queue, or a whole list in it. */
const queuePart = z.union([z.strictObject({ id: queueId }), z.strictObject({ groupId: queueId })])
const queueTimes = {
  /** In milliseconds. */
  startAt: z.number(),
  /** Null for no pause. */
  pauseAt: z.number().nullable(),
  /** The user agrees that the PC does not go to sleep before. */
  staysAwake: z.boolean(),
}
/** When the queue starts by itself, and how that went. */
export const queueScheduleSchema = z.object({
  ...queueTimes,
  phase: z.enum(['waiting', 'running', 'paused', 'missed']),
})
export type QueueSchedule = z.infer<typeof queueScheduleSchema>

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
      /** Only for videos of a list that went to the queue together. */
      groupId: queueId.nullable(),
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
      /** The user did not ask for it here: a followed list, a new try, the terminal or an AI app did. */
      isByItself: z.literal(true).optional(),
    }),
  ),
  /** Lists of videos that went to the queue together, also those that are over. */
  groups: z.array(z.object({ id: queueId, name: z.string(), saved: z.number() })),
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
  blocked: z.array(z.object({ site: siteSchema, failure: failureSchema, message: z.string() })),
  /** Why the queue stopped before its end. Null while it runs and after a normal end. */
  stop: z.object({ failure: failureSchema, message: z.string() }).nullable(),
  schedule: queueScheduleSchema.optional(),
  /** Streams and premieres that have not started yet. They wait beside the queue. */
  planned: z.array(plannedSchema).optional(),
  /** Sites that asked for proof, and when the user wants to hear about their videos again. */
  reminders: z.array(z.object({ site: siteSchema, at: z.number(), isDue: z.boolean() })).optional(),
  /** Downloads that were cut off, because Grabmux did not end in the usual way. */
  cutOff: cutOffSchema.pick({ at: true, by: true }).optional(),
  /** One of them that Grabmux records by itself. A new page also hears here what the last one started. */
  recording: z.object({ jobId, video: videoSchema, quality: qualityChoiceSchema }).optional(),
  /** The kept list in which Grabmux looks for new videos by itself, and how often the lists changed. */
  follow: z.object({ checking: z.number().nullable(), changes: z.number() }).optional(),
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
  'queue:add': {
    input: downloadChoice.extend({
      /** Each of them becomes a file of its own. */
      parts: z.array(partSchema).min(1).max(MAX_PARTS).optional(),
      /** Saves them at once. */
      start: z.boolean().optional(),
    }),
    output: queueAddReply,
  },
  /** Adds the chosen videos of a post that was read, with one quality. Saves them at once if asked. */
  'queue:add-post': {
    input: z.strictObject({
      videoIds: z.array(videoIdSchema).min(1).max(MAX_LINKS),
      quality: qualityChoiceSchema,
      subtitles: usualSubtitles,
      start: z.boolean(),
    }),
    output: queueAddReply,
  },
  /**
   * Adds videos that were not read yet, with a preset or with the usual choices from Settings. A video
   * that already waits in the queue is not added again.
   */
  'queue:add-links': {
    input: z.strictObject({
      links: z.array(z.string().max(200)).min(1).max(MAX_FROM_LIST),
      preset: z.string().max(40).optional(),
      /** The name of the file that they are from. They stay together as one group. */
      group: z.string().min(1).max(500).optional(),
    }),
    output: queueAddLinksReply,
  },
  /** Adds the chosen videos of a list as one group. Saves them at once if asked. */
  'queue:add-list': {
    input: z.strictObject({
      name: z.string().max(500),
      /** The list that the user keeps, whose new videos these are. */
      keptId: z.number().int().positive().optional(),
      quality: qualityChoiceSchema,
      subtitles: usualSubtitles,
      /** Writes the place in the list before the name of each file. */
      isNumbered: z.boolean(),
      isAlbum: z.literal(true).optional(),
      start: z.boolean(),
      videos: z
        .array(
          z.strictObject({
            id: videoIdSchema,
            title: z.string().max(500),
            place: z.number().int().positive(),
          }),
        )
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
  /** Goes on with what was cut off, or closes what is said about it. */
  'queue:cut-off': { input: z.strictObject({ goesOn: z.boolean() }), output: queueState },
  /** Reminds the user some hours later that videos of this site wait, or takes that back. */
  'queue:remind': {
    input: z.strictObject({ site: siteSchema, isWanted: z.boolean() }),
    output: queueState,
  },
  /** Starts the waiting downloads at this time. Null takes it back, or closes what is said about it. */
  'queue:schedule': { input: z.strictObject(queueTimes).nullable(), output: queueState },
  /**
   * Records a stream when it starts, or saves a premiere when it is published. Answers with a problem
   * or null.
   */
  'planned:add': { input: plannedFactsSchema, output: z.string().nullable() },
  'planned:remove': { input: z.strictObject({ videoId: videoIdSchema }), output: z.null() },
  /**
   * Puts a waiting video or a whole list elsewhere: one place on, to an end, or before another one. A
   * video of a list moves only inside it.
   */
  'queue:move': {
    input: z.strictObject({
      what: queuePart,
      to: z.union([z.enum(['up', 'down', 'top', 'end']), z.strictObject({ before: queuePart })]),
    }),
    output: queueState,
  },
  /** Does something with a whole list. What is paused or removed stops, and its files stay. */
  'queue:group': {
    input: z.strictObject({
      groupId: queueId,
      action: z.enum(['start', 'pause', 'retry', 'remove']),
    }),
    output: queueState,
  },
  /** What is known about a video in the queue. Null when it was not read since the app was opened. */
  'queue:video': { input: z.strictObject({ id: queueId }), output: videoSchema.nullable() },
  /** Changes what is saved of one that waits or failed, or of all that wait, also in one list. */
  'queue:change': {
    input: z.strictObject({
      id: queueId.nullable(),
      groupId: queueId.optional(),
      quality: qualityChoiceSchema,
      /** Those of several videos stay as they are, unless a preset is used. */
      subtitles: subtitleChoiceSchema.optional(),
      /** A preset was chosen for several videos, with its subtitles and chapters. */
      replacesAll: z.literal(true).optional(),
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
