import { z } from 'zod'

/** What yt-dlp says about a post. An entry without a video or a photo that can be saved is null. */
export const postSchema = z.object({
  _type: z.literal('playlist'),
  id: z.string(),
  availability: z.string().nullish(),
  description: z.string().nullish().catch(null),
  playlist_count: z.number().nullish().catch(null),
  entries: z.array(
    z
      .object({ formats: z.array(z.unknown()).default([]), grabmux_photo: z.unknown().optional() })
      .loose()
      .refine(({ formats, grabmux_photo }) => formats.length > 0 || grabmux_photo === true)
      .nullable()
      .catch(null),
  ),
})
