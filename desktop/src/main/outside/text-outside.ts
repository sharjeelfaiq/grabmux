import { isInLanguage } from '@shared/facts/text/language-codes'
import { trackName, type SubtitleTrack } from '@shared/facts/text/subtitles'
import type { Paragraph } from '@shared/facts/text/video-text'
import type { Around } from './outside-save'
import { readOutside, STOPPED, type Problem } from './read-outside'

interface TextWish {
  link: string
  /** As people write it, like "en" or "German". */
  language?: string | undefined
  mayTryUntested?: boolean
}

export interface OutsideText {
  title: string
  language: string
  isAutomatic: boolean
  /** The names of all languages that the video has. */
  languages: string[]
  paragraphs: Paragraph[]
}

const problem = (kind: string, message: string) => ({
  ok: false as const,
  problem: { kind, message },
})

/** What is said in a video, for a terminal or an AI app. */
export async function textOutside(
  around: Around,
  { link, language, mayTryUntested = false }: TextWish,
  signal: AbortSignal,
): Promise<{ ok: true; text: OutsideText } | { ok: false; problem: Problem }> {
  const read = await readOutside(around, link, { mayTryUntested, signal })
  if (!read.ok) return read
  const { details } = read.videos.find(({ details }) => details.subtitles.length > 0) ?? {
    details: undefined,
  }
  if (!details) {
    return problem('no-text', 'This video has no subtitles, so there is no text to read.')
  }
  const languages = details.subtitles.map(trackName)
  const track = language === undefined ? undefined : trackIn(details.subtitles, language)
  if (language !== undefined && !track) {
    return problem(
      'no-language',
      `This video has no text in "${language}". It has: ${languages.join(', ')}.`,
    )
  }
  const reply = await around.backend.texts.get(
    { videoId: details.id, ...(track && { language: track.id }) },
    signal,
  )
  if (reply.status === 'stopped') return { ok: false, problem: STOPPED }
  if (reply.status !== 'ok') {
    const message = reply.status === 'failed' ? reply.message : 'This video has no subtitles.'
    return problem('no-text', message)
  }
  const { title, track: shown, paragraphs } = reply.text
  const about = { language: trackName(shown), isAutomatic: shown.isAutomatic, languages }
  return { ok: true, text: { title, ...about, paragraphs } }
}

/** Real subtitles come first in the list, and before automatic captions. */
function trackIn(tracks: readonly SubtitleTrack[], language: string): SubtitleTrack | undefined {
  const wanted = language.trim().toLowerCase()
  return (
    tracks.find(({ id }) => id.toLowerCase() === wanted) ??
    tracks.find((track) => trackName(track).toLowerCase() === wanted) ??
    tracks.find(({ name }) => name.toLowerCase() === wanted) ??
    tracks.find(({ id }) => isInLanguage(id, wanted))
  )
}
