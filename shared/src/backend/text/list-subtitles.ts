import { z } from 'zod'
import { languageName } from '@shared/facts/text/language-names'
import type { SubtitleTrack } from '@shared/facts/text/subtitles'

/** By language. A list that cannot be read must not stop the download of the video. */
export const subtitlesSchema = z
  .record(z.string(), z.array(z.object({ name: z.string().nullish(), url: z.string().nullish() })))
  .nullish()
  .catch(null)
type SubtitleLists = z.infer<typeof subtitlesSchema>

/** YouTube offers its automatic captions in every language, translated by a machine. */
const isTranslation = (files: { url?: string | null }[]) =>
  files.some(({ url }) => /[?&]tlang=/.test(url ?? ''))

/** A language of the lists that yt-dlp knows how to ask for. */
const languagesIn = (lists: SubtitleLists) =>
  Object.entries(lists ?? {})
    // The replay of a live chat is listed as if it were a language.
    .filter(([id, files]) => /^\w[\w-]{0,63}$/.test(id) && id !== 'live_chat' && files.length > 0)
    .map(([id, files]) => {
      const name = files.find(({ name }) => name)?.name ?? languageName(id)
      return { id, files, name: name.replace(/ \(Original\)$/, '') }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))

/** Real subtitles first, then the automatic captions in the language that is spoken. */
export function listSubtitles(manual: SubtitleLists, automatic: SubtitleLists): SubtitleTrack[] {
  const list = (lists: SubtitleLists, isAutomatic: boolean) =>
    languagesIn(lists)
      .filter(({ files }) => !isTranslation(files))
      .map(({ id, name }) => ({ id, name, isAutomatic }))
  const real = list(manual, false)
  const captions = list(automatic, true)
  const originals = captions.filter(({ id }) => id.endsWith('-orig'))
  return [
    ...real,
    ...(originals.length > 0 ? originals : captions).filter(
      ({ id }) => !real.some((track) => track.id === id),
    ),
  ]
}

/** Without those that the video has as real subtitles, which yt-dlp would take in their place. */
export const listTranslations = (
  manual: SubtitleLists,
  automatic: SubtitleLists,
): SubtitleTrack[] =>
  languagesIn(automatic)
    .filter(({ id, files }) => isTranslation(files) && !manual?.[id]?.length)
    .map(({ id, name }) => ({ id, name, isAutomatic: true, isTranslated: true }))
