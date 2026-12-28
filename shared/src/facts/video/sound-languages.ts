import { z } from 'zod'
import { isInLanguage } from '@shared/facts/text/language-codes'
import { languageName } from '@shared/facts/text/language-names'

/** More would make a file large without being of use. */
export const MAX_SOUND_LANGUAGES = 5

// The codes go to yt-dlp, where some other characters have a meaning.
const code = z.string().regex(/^[A-Za-z0-9][\w-]{0,30}$/)

/** The languages of the sound, the first one is what players start with. */
export const soundLanguagesSchema = z.array(code).min(1).max(MAX_SOUND_LANGUAGES)

export const soundTrackSchema = z.object({
  id: code,
  /** The language, like "Portuguese (BR)". */
  name: z.string(),
  /** 'other' when the site does not say what it is. */
  kind: z.enum(['original', 'dubbed', 'machine', 'described', 'other']),
  /** Null if the site does not say it, or if there is only a whole file. */
  estimatedBytes: z.number().nullable(),
})
export type SoundTrack = z.infer<typeof soundTrackSchema>

const KINDS: Record<SoundTrack['kind'], string> = {
  original: ' (original)',
  dubbed: ' (dubbed)',
  machine: ' (dubbed by machine)',
  described: ' (with descriptions)',
  other: '',
}
export const soundName = ({ name, kind }: SoundTrack): string => `${name}${KINDS[kind]}`

const DESCRIBED = /-desc$/

/** The languages in words, when no video is known. */
export const languagesText = (ids: readonly string[]): string =>
  ids
    .map(
      (id) =>
        `${languageName(id.replace(DESCRIBED, ''))}${DESCRIBED.test(id) ? KINDS.described : ''}`,
    )
    .join(' and ')

/** What a site plays when nobody chooses, as far as it says so. */
export const usualSound = (tracks: readonly SoundTrack[]): SoundTrack | undefined =>
  tracks.find(({ kind }) => kind === 'original') ?? (tracks.length === 1 ? tracks[0] : undefined)

/** The tracks for the wanted languages. A track with descriptions is used only if it was chosen itself. */
export function wantedSounds(
  tracks: readonly SoundTrack[],
  wanted: readonly string[],
): { found: SoundTrack[]; missing: string[] } {
  const found: SoundTrack[] = []
  const missing: string[] = []
  for (const language of wanted) {
    const track =
      tracks.find(({ id }) => id === language) ??
      tracks.find(({ id, kind }) => kind !== 'described' && isInLanguage(id, language))
    if (!track) missing.push(language)
    else if (!found.includes(track)) found.push(track)
  }
  return { found, missing }
}
