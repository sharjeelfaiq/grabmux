import { z } from 'zod'
import { videoIdSchema } from './video-id'
import { failureSchema } from '../failures'
import { versionSchema } from '../picture'
import { songSchema } from '../song'
import { soundTrackSchema } from '../sound-languages'
import { subtitleTrackSchema } from '../subtitles'
import { MAX_VIDEO_NAME } from '../video-name'

const pastedText = z.string().max(4000)

const soundSize = z.object({ estimatedBytes: z.number().nullable() })
const availableSound = soundSize.nullable()
const availableQuality = z.object({
  resolution: z.number(),
  label: z.string(),
  estimatedBytes: z.number().nullable(),
})

/** In seconds from the beginning. */
const chapterSchema = z.object({
  title: z.string(),
  startSeconds: z.number(),
  endSeconds: z.number(),
})

export const videoSchema = z.object({
  id: z.string(),
  title: z.string(),
  channel: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  thumbnailUrl: z.string().nullable(),
  /** False for a post with photos, which has only a sound. */
  hasPicture: z.boolean(),
  /** It is a photo of a story, and not a video. */
  isPhoto: z.literal(true).optional(),
  /** Highest first. */
  qualities: z.array(availableQuality),
  /** The pictures behind them, best first. Missing if there is nothing to choose. */
  versions: z.array(versionSchema).optional(),
  /** YouTube also has copy-protected versions, which are not offered. */
  isPartlyProtected: z.boolean(),
  /**
   * YouTube offers only a low quality and may be holding back better ones. Says whether it was asked
   * with the sign-in.
   */
  heldBack: z.enum(['signed-in', 'signed-out']).nullable(),
  /** What 'Plays anywhere' would save. */
  compatible: availableQuality.nullable(),
  /** Null when the video has no separate audio stream. */
  audio: availableSound,
  /** Null when none of its separate audio streams is AAC. */
  audioM4a: availableSound,
  /** The formats in which the site itself sends the sound, so that nothing is converted. */
  ownSounds: z
    .object({ opus: soundSize.optional(), aac: soundSize.optional(), flac: soundSize.optional() })
    .optional(),
  /** What is written into a sound file if the user does not correct it. Missing for a stream. */
  song: songSchema.optional(),
  /** The languages of the sound. Missing unless there are several. */
  sounds: z.array(soundTrackSchema).optional(),
  /** Real subtitles first, then automatic captions. */
  subtitles: z.array(subtitleTrackSchema),
  /** What YouTube can translate by machine. Missing when there is nothing. */
  translations: z.array(subtitleTrackSchema).optional(),
  chapters: z.array(chapterSchema),
  /** The link was that of a clip, which is this part of the video. */
  clip: z.object({ start: z.number(), end: z.number() }).optional(),
  /** A part of it cannot be downloaded alone, so Grabmux downloads the whole video and cuts it. */
  isOnlyWhole: z.literal(true).optional(),
  /** It is a stream that is still running. The sizes are those of an hour. */
  isLive: z.literal(true).optional(),
})
export type Video = z.infer<typeof videoSchema>

const linkReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), id: z.string(), url: z.string() }),
  z.object({ ok: z.literal(false), problem: z.string(), message: z.string() }),
])

const detailsReply = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    video: videoSchema,
    /** Set when the link leads to more than this one video. */
    post: z
      .object({
        /** All of them, also the first one. */
        videos: z.array(videoSchema),
        /** Those that are not saved. The photos of a story are among the videos. */
        photos: z.number(),
        /** The page has more videos than these. */
        hasMore: z.literal(true).optional(),
      })
      .optional(),
  }),
  z.object({ status: z.literal('rejected'), message: z.string() }),
  /** A short link led to this list. */
  z.object({ status: z.literal('list'), link: z.string() }),
  z.object({ status: z.literal('failed'), failure: failureSchema }),
  /** A newer link was pasted before this one finished loading. */
  z.object({ status: z.literal('replaced') }),
])
export type Post = NonNullable<Extract<DetailsReply, { status: 'ok' }>['post']>
export type DetailsReply = z.infer<typeof detailsReply>

export const videoRequests = {
  'link:check': { input: z.strictObject({ text: pastedText }), output: linkReply },
  /** How the file of a video would be called with this name, or without one with its title. */
  'video:file-name': {
    input: z.strictObject({ videoId: videoIdSchema, name: z.string().max(MAX_VIDEO_NAME) }),
    output: z.string().nullable(),
  },
  /** Copies the link of a video that Grabmux knows. Answers with a problem or null. */
  'link:copy': {
    input: z.strictObject({ videoId: videoIdSchema }),
    output: z.string().nullable(),
  },
  /** The video that another program asked Grabmux to show. Answers with each one only once. */
  'link:take': { input: z.undefined(), output: z.string().nullable() },
  'video:details': {
    input: z.strictObject({
      text: pastedText,
      /** Reads this video once as a guest. The saved sign-in stays. */
      withoutSignIn: z.boolean().optional(),
      /** The user read the notice about sites that nobody tested. */
      isUntested: z.literal(true).optional(),
      /** Of a video that has one. It is used for this reading and kept nowhere. */
      password: z.string().min(1).max(200).optional(),
      /** For a download that goes on. What was read a short time ago is enough then. */
      goesOn: z.boolean().optional(),
    }),
    output: detailsReply,
  },
} as const
