import type { SoundCover, Video } from '@shared/api'
import { inWordsOf } from '@shared/count-videos'
import {
  CONTAINER_NAMES,
  DEFAULT_MP3_LEVEL,
  mp3LevelOf,
  usualContainerSchema,
  type Mp3Level,
  type QualityChoice,
} from '@shared/quality'
import { siteOf } from '@shared/sites'
import type { Theme } from '@shared/theme'

/** The choices on the page Settings that both apps have. */
export const RESOLUTION_CHOICES: QualityChoice[] = [2160, 1440, 1080, 720, 480, 360].map(
  (resolution) => ({ kind: 'resolution', resolution }),
)

export const MP3_LEVELS: { value: Mp3Level; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'small', label: 'Small' },
]
const mp3 = (level: Mp3Level): QualityChoice => ({ kind: 'audio', format: 'mp3', level })
export const AUDIO_CHOICES: QualityChoice[] = [
  { kind: 'audio' },
  { kind: 'audio', format: 'm4a' },
  ...MP3_LEVELS.map(({ value }) => mp3(value)),
]

/** For a video that was not read yet. */
const GENERAL_CHOICES: QualityChoice[] = [
  { kind: 'compatible' },
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  ...AUDIO_CHOICES,
]

/** Also with a resolution that is not among the usual ones. */
export function generalChoices(chosen: QualityChoice, isOnlySound = false): QualityChoice[] {
  const usual = isOnlySound ? AUDIO_CHOICES : GENERAL_CHOICES
  const isUsual = usual.some((choice) => qualityValue(choice) === qualityValue(chosen))
  return isUsual ? usual : [...usual, chosen]
}

/** A name for each of them that a list can use as its value. */
export function qualityValue(choice: QualityChoice): string {
  if (choice.kind === 'resolution') return `${choice.resolution}`
  const level = mp3LevelOf(choice)
  if (level) return `mp3-${level}`
  return choice.kind === 'audio' && choice.format ? choice.format : choice.kind
}

export const CONTAINER_CHOICES = usualContainerSchema.options.map((value) => ({
  value,
  label: CONTAINER_NAMES[value],
}))

const SOUND_CHOICES = [
  { value: 'original', label: 'Original' },
  { value: 'm4a', label: 'M4A' },
  { value: 'mp3', label: 'MP3' },
] as const
type SoundFormat = (typeof SOUND_CHOICES)[number]['value']

/** What can be chosen for the sound of this video, and what it means. */
export function soundChoices({ id, audioM4a }: Video, choice: QualityChoice) {
  const level = mp3LevelOf(choice)
  const chosen: SoundFormat = choice.kind === 'audio' && choice.format ? choice.format : 'original'
  const original = audioM4a
    ? 'Original is the best sound. If a player cannot open it, choose M4A or MP3.'
    : inWordsOf(
        siteOf(id),
        'This video has no M4A sound. Grabmux will save it in its original format.',
      )
  return {
    formats: SOUND_CHOICES.filter(({ value }) => value !== 'm4a' || audioM4a),
    chosen,
    level,
    note: level
      ? 'MP3 is converted, which loses a little. Original keeps the best sound.'
      : original,
  }
}

export function withSoundFormat(format: SoundFormat): QualityChoice {
  if (format === 'mp3') return mp3(DEFAULT_MP3_LEVEL)
  return format === 'm4a' ? { kind: 'audio', format } : { kind: 'audio' }
}
export const withMp3Level = mp3

export const themeChoices = (system: string): { value: Theme; label: string }[] => [
  { value: 'system', label: system },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export const FILE_DETAILS_NOTE =
  'Title, channel, date and link are written into each file, so that players can show them. Picture and sound stay as they are.'

export const CHAPTERS_NOTE =
  'If a video has chapters, they are written into its file, so that players can jump to them.'

export const SOUND_COVERS: { value: SoundCover; label: string }[] = [
  { value: 'whole', label: 'Whole picture' },
  { value: 'square', label: 'Cut to a square' },
  { value: 'none', label: 'None' },
]
export const COVER_NOTE =
  'Players show the picture of the video as the cover of the file. WebM files have no place for one, and YouTube often sends the original sound as WebM.'

/** The parts of the page Settings, in their order. */
export const SETTINGS_GROUPS = ['Saving', 'Files', 'Internet', 'Sign-ins', 'App'] as const
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number]
