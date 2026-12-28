import { z } from 'zod'
import { isInLanguage } from './language-codes'
import { languageName } from './language-names'

export const subtitleTrackSchema = z.object({
  /** The code of the site for the language, such as "en" or "pt-BR". */
  id: z.string(),
  /** The language in English. */
  name: z.string(),
  /** Made by speech recognition. */
  isAutomatic: z.boolean(),
  /** Translated from those by a machine. */
  isTranslated: z.literal(true).optional(),
})
export type SubtitleTrack = z.infer<typeof subtitleTrackSchema>

export const subtitleFormatSchema = z.enum(['srt', 'vtt', 'ass', 'lrc', 'txt'])
export type SubtitleFormat = z.infer<typeof subtitleFormatSchema>

/** So many languages can be remembered in Settings. */
export const MAX_USUAL_LANGUAGES = 3
export const usualLanguagesSchema = z
  .array(z.string().regex(/^[a-z]{2,3}$/))
  .max(MAX_USUAL_LANGUAGES)

export const subtitleChoiceSchema = z.object({
  /** The ids go to yt-dlp, where other characters have a meaning. */
  languages: z
    .array(z.string().regex(/^\w[\w-]{0,63}$/))
    .min(1)
    .max(200),
  /** Inside the video file instead of beside it. */
  embed: z.boolean(),
  /** The type of a file beside it. SRT if it is missing. */
  format: subtitleFormatSchema.optional(),
  /** These are the languages from Settings, chosen before it was known which ones the video has. */
  isUsual: z.literal(true).optional(),
})
export type SubtitleChoice = z.infer<typeof subtitleChoiceSchema>

/** What became of the chosen subtitles. The names are ready to be shown. */
export const subtitleResultSchema = z.object({
  saved: z.array(z.string()),
  missing: z.array(z.string()),
  /** "beside-instead" means that they could not be put inside the video, and "alone" that there is none. */
  place: z.enum(['inside', 'beside', 'beside-instead', 'alone']),
})
export type SubtitleResult = z.infer<typeof subtitleResultSchema>

export function trackName({ name, isAutomatic, isTranslated }: SubtitleTrack): string {
  if (isTranslated) return `${name} (machine translation)`
  return isAutomatic ? `${name} (automatic)` : name
}

/** For each language from Settings the best track that the video has. Translations are never taken. */
export function usualTracks(tracks: readonly SubtitleTrack[], languages: readonly string[]) {
  const found: SubtitleTrack[] = []
  const missing: string[] = []
  for (const language of languages) {
    // The real ones come first.
    const track = tracks.find(({ id }) => isInLanguage(id, language))
    if (track) found.push(track)
    else missing.push(languageName(language))
  }
  return { found, missing }
}

export const missingSubtitlesMessage = (names: readonly string[]) =>
  `These subtitles could not be saved: ${names.join(', ')}.`

const PLACES: Record<SubtitleResult['place'], string> = {
  inside: ' inside the video',
  beside: ' beside the video',
  'beside-instead': ' beside the video',
  alone: '',
}

/** What the last download says about them. */
export const subtitleTexts = ({ saved, missing, place }: SubtitleResult) => ({
  saved:
    saved.length > 0
      ? `Subtitles${PLACES[place]}: ${saved.join(', ')}.${place === 'beside-instead' ? ' They could not be put inside the file.' : ''}`
      : null,
  missing:
    missing.length > 0
      ? `${missingSubtitlesMessage(missing)}${place === 'alone' ? '' : ' The video is complete.'}`
      : null,
})
