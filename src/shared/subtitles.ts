import { z } from 'zod'

export const subtitleTrackSchema = z.object({
  /** YouTube's code for the language, such as "en" or "pt-BR". */
  id: z.string(),
  /** The language in English. */
  name: z.string(),
  /** Made by YouTube's speech recognition. */
  isAutomatic: z.boolean(),
})
export type SubtitleTrack = z.infer<typeof subtitleTrackSchema>

export const subtitleChoiceSchema = z.object({
  /** The ids go to yt-dlp, where other characters have a meaning. */
  languages: z
    .array(z.string().regex(/^\w[\w-]{0,63}$/))
    .min(1)
    .max(200),
  /** Inside the video file instead of beside it. */
  embed: z.boolean(),
})
export type SubtitleChoice = z.infer<typeof subtitleChoiceSchema>

/** What became of the chosen subtitles. The names are ready to be shown. */
export const subtitleResultSchema = z.object({
  saved: z.array(z.string()),
  missing: z.array(z.string()),
  /** "beside-instead" means that they could not be put inside the video. */
  place: z.enum(['inside', 'beside', 'beside-instead']),
})
export type SubtitleResult = z.infer<typeof subtitleResultSchema>

export const trackName = ({ name, isAutomatic }: SubtitleTrack) =>
  isAutomatic ? `${name} (automatic)` : name

export const missingSubtitlesMessage = (names: readonly string[]) =>
  `These subtitles could not be saved: ${names.join(', ')}.`
