import { z } from 'zod'
import { formatDuration } from '@shared/common/format-duration'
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

/** Finds the words as they are written, whatever the size of their letters. */
const search = (words: string) =>
  new RegExp(`(${words.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'iu')

/** The paragraphs with these words, or all of them without words. */
export function paragraphsWith(paragraphs: readonly Paragraph[], words: string): Paragraph[] {
  const wanted = search(words)
  return paragraphs.filter(({ text }) => wanted.test(text))
}

/** Every second part is what was searched for. */
export const splitAtWords = (text: string, words: string): string[] =>
  words.trim() ? text.split(search(words)) : [text]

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
