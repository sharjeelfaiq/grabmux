import { z } from 'zod'
import { chaptersSchema } from '@shared/backend/files/chapters'
import { subtitlesSchema } from '@shared/backend/text/list-subtitles'

const formatSchema = z.object({
  format_id: z.string(),
  ext: z.string(),
  /** How it is downloaded. */
  protocol: z.string().nullish(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  fps: z.number().nullish(),
  vcodec: z.string().nullish(),
  acodec: z.string().nullish(),
  audio_channels: z.number().nullish(),
  tbr: z.number().nullish(),
  filesize: z.number().nullish(),
  filesize_approx: z.number().nullish(),
  dynamic_range: z.string().nullish(),
  language: z.string().nullish(),
  language_preference: z.number().nullish(),
  format_note: z.string().nullish(),
  /** True, or 'maybe' if yt-dlp is not sure. */
  has_drm: z.union([z.boolean(), z.string()]).nullish(),
})
export type VideoFormat = z.infer<typeof formatSchema>

/** What Grabmux reads of the JSON that yt-dlp prints for a video. */
export const detailsSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  channel: z.string().nullish(),
  uploader: z.string().nullish(),
  channel_url: z.string().nullish().catch(null),
  uploader_url: z.string().nullish().catch(null),
  duration: z.number().nullish(),
  upload_date: z.string().nullish().catch(null),
  thumbnail: z.string().nullish(),
  thumbnails: z
    .array(z.object({ url: z.string(), width: z.number().nullish(), height: z.number().nullish() }))
    .nullish()
    .catch(null),
  live_status: z.string().nullish(),
  age_limit: z.number().nullish().catch(null),
  availability: z.string().nullish(),
  formats: z.array(formatSchema).default([]),
  /** yt-dlp has already left out streams that are certainly protected. */
  _has_drm: z.boolean().nullish().catch(null),
  chapters: chaptersSchema,
  subtitles: subtitlesSchema,
  automatic_captions: subtitlesSchema,
  /** From additions/clips.ts. */
  grabmux_clip: z.object({ id: z.string(), start: z.number(), end: z.number() }).nullish(),
  /** From additions/say-public.ts. */
  grabmux_photo: z.literal(true).nullish(),
})
