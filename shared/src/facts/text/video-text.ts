import { z } from 'zod'
import { formatDuration } from '@shared/common/format-duration'
import { placesIn, wantedIn } from '@shared/facts/search/find-words'
import { subtitleTrackSchema, usualTracks, type SubtitleTrack } from './subtitles'
import { isInLanguage } from './language-codes'

const paragraphSchema = z.object({
  /** When it begins in the video. */
  seconds: z.number(),
  text: z.string(),
})
export type Paragraph = z.infer<typeof paragraphSchema>

/** What is said in a video, from the subtitles that its site has. */
export const videoTextSchema = z.object({
  title: z.string(),
  /** The languages that the video has. */
  tracks: z.array(subtitleTrackSchema),
  /** The one that is shown. */
  track: subtitleTrackSchema,
  paragraphs: z.array(paragraphSchema),
})

/** The paragraphs with these words, or all of them without words. */
export function paragraphsWith(paragraphs: readonly Paragraph[], words: string): Paragraph[] {
  const wanted = wantedIn(words)
  return paragraphs.filter(
    ({ text }, index) =>
      wanted.length === 0 || placesIn(wanted, text, paragraphs[index + 1]?.text).length > 0,
  )
}

/** As a player shows it, where a second counts only when it is over. */
export const timeOf = (seconds: number): string => formatDuration(Math.floor(seconds))

/** To read or to print, without times. */
export const plainTextOf = (paragraphs: readonly Paragraph[]): string =>
  paragraphs.map(({ text }) => `${text}\n`).join('\n')

/**
 * The language to begin with: one from Settings, or the one that is spoken. Automatic captions are listed
 * only in that one, and real subtitles in it are better.
 */
export function firstTrack(
  tracks: readonly SubtitleTrack[],
  languages: readonly string[],
): SubtitleTrack | undefined {
  const spoken = tracks.find(({ isAutomatic }) => isAutomatic)
  return (
    usualTracks(tracks, languages).found[0] ??
    (spoken && tracks.find(({ id }) => isInLanguage(id, spoken.id))) ??
    spoken ??
    tracks.find(({ id }) => isInLanguage(id, 'en')) ??
    tracks[0]
  )
}
