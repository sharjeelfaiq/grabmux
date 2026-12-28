import { languageName } from '@shared/facts/text/language-names'
import { soundTrackSchema, type SoundTrack } from '@shared/facts/video/sound-languages'
import type { VideoFormat } from './details-schema'
import { hasAudio, hasVideo } from './site-formats'

/** What yt-dlp gives the sound that YouTube calls the original. */
const ORIGINAL = 10
const DESCRIBED = /-desc$/

/** The languages that the site names for the sound, the original first. */
export function listSounds(
  formats: readonly VideoFormat[],
  bytesOf: (formats: VideoFormat[]) => number | null,
): SoundTrack[] {
  const byLanguage = new Map<string, VideoFormat[]>()
  for (const format of formats) {
    const { language } = format
    if (!language || !hasAudio(format)) continue
    byLanguage.set(language, [...(byLanguage.get(language) ?? []), format])
  }
  const hasOriginal = [...byLanguage.values()].some((all) => all.some(isOriginal))
  return [...byLanguage]
    .map(([id, all]) => ({
      id,
      name: languageName(id.replace(DESCRIBED, '')),
      kind: kindOf(id, all, hasOriginal),
      estimatedBytes: bytesOf(all),
    }))
    .filter((track) => soundTrackSchema.safeParse(track).success)
    .sort(
      (a, b) =>
        Number(b.kind === 'original') - Number(a.kind === 'original') ||
        a.name.localeCompare(b.name, 'en'),
    )
}

/** Leaves only this language, for what is offered as separate sound. */
export const inOneLanguage = (formats: VideoFormat[], id: string): VideoFormat[] =>
  formats.filter((format) => hasVideo(format) || format.language === id)

const isOriginal = ({ language_preference }: VideoFormat) => language_preference === ORIGINAL

function kindOf(id: string, formats: VideoFormat[], hasOriginal: boolean): SoundTrack['kind'] {
  if (DESCRIBED.test(id)) return 'described'
  if (formats.some(isOriginal)) return 'original'
  // YouTube writes "German dubbed-auto" when a machine did it.
  if (formats.some(({ format_note }) => /dubbed-auto|auto-dubbed/i.test(format_note ?? ''))) {
    return 'machine'
  }
  return hasOriginal ? 'dubbed' : 'other'
}
