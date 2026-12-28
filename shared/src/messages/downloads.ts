import { z } from 'zod'
import { failureSchema } from '@shared/facts/problems/failures'
import { videoIdSchema } from './video-id'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { subtitleChoiceSchema, subtitleResultSchema } from '@shared/facts/text/subtitles'

export const jobId = z.string().min(1).max(64)

const startReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), jobId, warnings: z.array(z.string()) }),
  z.object({
    ok: z.literal(false),
    problem: z.enum([
      'busy',
      'details-missing',
      'files-missing',
      'folder-missing',
      'folder-not-writable',
      'folder-of-app',
      'not-enough-space',
      'file-too-large',
      /** The video is shorter than it was. */
      'wrong-part',
      /** The queue takes no running streams, and one recording has to be saved before the next. */
      'cannot-record',
      /** It went to the queue and waits there for a connection that costs no data. */
      'waits',
    ]),
    message: z.string(),
  }),
])
export type StartReply = z.infer<typeof startReply>

export const downloadChoice = z.strictObject({
  videoId: videoIdSchema,
  quality: qualityChoiceSchema,
  subtitles: subtitleChoiceSchema.optional(),
})

/** What did not work, although the file is good and was saved. */
export const savedNotes = z.array(
  z.enum([
    ...['original-sound', 'other-language', 'other-picture', 'over-limit', 'not-exact'],
    ...['no-details', 'no-chapters', 'no-cover', 'no-extras', 'not-split'],
    ...['no-sponsors', 'sponsors-unknown', 'sponsors-left'],
    ...['not-listed', 'not-listed-full'],
    ...['live-lost', 'live-gap', 'live-limit', 'live-full'],
  ] as const),
)
export type SavedNote = z.infer<typeof savedNotes>[number]

export const progressSchema = z.object({
  step: z.enum([
    'video',
    'audio',
    'recording',
    'merging',
    'checking',
    'converting',
    'cutting',
    'removing',
    'splitting',
    'subtitles',
    'files',
  ]),
  /** For the whole job. Null while the size is unknown. */
  percent: z.number().min(0).max(100).nullable(),
  /** For the picture or the sound alone, while its size is known, and for converting. */
  streamPercent: z.number().min(0).max(100).optional(),
  bytesPerSecond: z.number().nullable(),
  secondsLeft: z.number().nullable(),
  /** Set while waiting to connect again after the connection was lost. */
  retry: z.object({ attempt: z.number(), of: z.number() }).optional(),
  /** Of a stream that is still running. Nobody knows how much of it there will be. */
  recorded: z
    .object({
      seconds: z.number(),
      bytes: z.number(),
      /** Nothing new has come for some time. */
      waits: z.boolean(),
    })
    .optional(),
  /** The speed limit of this download, in megabytes per second, while there is one. */
  speedLimit: z.number().optional(),
  /** Why the files of an earlier attempt could not be used. */
  restarted: z.enum(['changed', 'damaged']).optional(),
})
export type Progress = z.infer<typeof progressSchema>
export type RestartReason = NonNullable<Progress['restarted']>
export type DownloadStep = Progress['step']

export const downloadEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('progress'), jobId, progress: progressSchema }),
  z.object({
    type: z.literal('finished'),
    jobId,
    file: z.string(),
    /** Of all files together, if there are several. */
    bytes: z.number(),
    /** How many files the chapters became. The first one is named above. */
    files: z.number().int().positive().optional(),
    /** Only if subtitles were chosen. */
    subtitles: subtitleResultSchema.optional(),
    notes: savedNotes.optional(),
  }),
  z.object({
    type: z.literal('cancelled'),
    jobId,
    /** Nobody stopped it. It waits in the queue for a connection that costs no data. */
    waits: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('failed'),
    jobId,
    failure: failureSchema,
    /** True when starting the same download again goes on from where it stopped. */
    canResume: z.boolean(),
    /** True when both streams were kept, so joining them can be tried again. */
    canMergeAgain: z.boolean(),
  }),
])
export type DownloadEvent = z.infer<typeof downloadEventSchema>

const unfinishedList = z.array(
  z.object({
    id: z.number().int().positive(),
    videoId: z.string(),
    title: z.string(),
    quality: qualityChoiceSchema,
    subtitles: subtitleChoiceSchema.optional(),
    /** A stream was being recorded. What there is can be saved without the site. */
    isRecording: z.literal(true).optional(),
    /** What its files take up on the drive. */
    bytes: z.number(),
  }),
)
export type UnfinishedList = z.infer<typeof unfinishedList>

export const downloadRequests = {
  'download:start': { input: downloadChoice, output: startReply },
  'download:cancel': {
    input: z.strictObject({ jobId, keepPartialFiles: z.boolean() }),
    output: z.null(),
  },
  /** Ends the recording of a stream and saves what there is. */
  'download:finish': { input: z.strictObject({ jobId }), output: z.null() },
  /** The running download goes on from its files, as fast as possible. */
  'download:lift-limit': { input: z.strictObject({ jobId }), output: z.null() },
  'download:merge-again': { input: z.strictObject({ jobId }), output: startReply },
  /** Deletes the streams that were kept for merging again. */
  'download:delete-files': { input: z.strictObject({ jobId }), output: z.null() },
  /** Works only for files saved since the app was opened. Answers with a problem or null. */
  'download:open': {
    input: z.strictObject({ jobId, action: z.enum(['open', 'show']) }),
    output: z.string().nullable(),
  },
  /**
   * Downloads that stopped before the end and are neither running nor in the queue.
   * Starting one again with the same quality goes on from its files.
   */
  'unfinished:get': { input: z.undefined(), output: unfinishedList },
  /** Saves a recording that did not come to its end. */
  'unfinished:save': {
    input: z.strictObject({ id: z.number().int().positive() }),
    output: startReply,
  },
  /** Deletes the partial files of one of them. */
  'unfinished:delete': {
    input: z.strictObject({ id: z.number().int().positive() }),
    output: unfinishedList,
  },
} as const
