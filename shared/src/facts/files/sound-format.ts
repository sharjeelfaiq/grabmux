import { z } from 'zod'

/** How large an MP3 is, in kbit/s. */
const MP3_KBPS = { high: 320, normal: 192, small: 128 } as const
export const mp3LevelSchema = z.enum(['high', 'normal', 'small'])
export type Mp3Level = z.infer<typeof mp3LevelSchema>
export const DEFAULT_MP3_LEVEL: Mp3Level = 'high'

/** M4A is only ever the sound of the site. The others are converted if the site does not have them. */
export const soundFormatSchema = z.enum(['m4a', 'mp3', 'opus', 'aac', 'flac', 'wav'])
export type SoundFormat = z.infer<typeof soundFormatSchema>
export type MadeFormat = Exclude<SoundFormat, 'm4a'>
export const SOUND_FORMAT_NAMES: Record<SoundFormat, string> = {
  ...{ m4a: 'M4A', mp3: 'MP3', opus: 'Opus', aac: 'AAC', flac: 'FLAC', wav: 'WAV' },
}

/** In kbit/s. FLAC depends on the sound, and this is usual for music. WAV always has 16 bits at 48 kHz. */
const MADE_KBPS = { opus: 160, aac: 256, flac: 900, wav: 1536 } as const

/** What the finished sound becomes. */
export interface MadeSound {
  format: MadeFormat
  kbps: number
}

interface SoundChoice {
  kind: string
  format?: SoundFormat | undefined
  level?: Mp3Level | undefined
}

/** Nothing when the sound is saved as the site sends it. */
export function madeSoundOf({ kind, format, level }: SoundChoice): MadeSound | undefined {
  if (kind !== 'audio' || !format || format === 'm4a') return undefined
  const kbps = format === 'mp3' ? MP3_KBPS[level ?? DEFAULT_MP3_LEVEL] : MADE_KBPS[format]
  return { format, kbps }
}

export const bytesOfMade = ({ kbps }: MadeSound, seconds: number | null): number | null =>
  seconds === null ? null : Math.round((kbps * 1000 * seconds) / 8)

/** They hold every detail of the sound, but not more than the site sent. */
export const isLarge = (format: SoundFormat | undefined): boolean =>
  format === 'flac' || format === 'wav'
