import type { Settings, SoundCover, Video } from '@shared/api'
import { inWordsOf } from '@shared/common/count-videos'
import {
  CONTAINER_NAMES,
  mp3LevelOf,
  usualContainerSchema,
  type QualityChoice,
} from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import {
  DEFAULT_MP3_LEVEL,
  isLarge,
  SOUND_FORMAT_NAMES,
  type Mp3Level,
  type SoundFormat,
} from '@shared/facts/files/sound-format'
import type { Sound } from '@shared/facts/app/sounds'
import type { Theme } from '@shared/facts/app/theme'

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
  ...(['opus', 'aac', 'flac', 'wav'] as const).map((format): QualityChoice => ({
    kind: 'audio',
    format,
  })),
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

type SoundKind = 'original' | SoundFormat
const SOUND_KINDS: SoundKind[] = ['original', 'm4a', 'mp3', 'opus', 'aac', 'flac', 'wav']
const nameOfKind = (kind: SoundKind) =>
  kind === 'original' ? 'Original' : SOUND_FORMAT_NAMES[kind]

/** The sound of the site, if that is what the user wants to have. */
export function ownSound({ ownSounds }: Pick<Video, 'ownSounds'>, choice: QualityChoice) {
  if (choice.kind !== 'audio') return undefined
  const { format } = choice
  return format === 'opus' || format === 'aac' || format === 'flac'
    ? ownSounds?.[format]
    : undefined
}

/** What someone has to know before choosing one of these for videos that were not read yet. */
export const largeSoundNote = (choice: QualityChoice): string | null =>
  choice.kind === 'audio' && choice.format && isLarge(choice.format)
    ? `${SOUND_FORMAT_NAMES[choice.format]} files are much larger than the original, but do not sound better.`
    : null

function noteOf(video: Video, choice: QualityChoice): string {
  const format = choice.kind === 'audio' ? choice.format : undefined
  if (format && format !== 'm4a') {
    const name = SOUND_FORMAT_NAMES[format]
    if (ownSound(video, choice)) return `The site sends ${name}, so nothing is converted.`
    const large = largeSoundNote(choice)
    if (large) return `${name} is converted. ${large}`
    return `${name} is converted, which loses a little. Original keeps the best sound.`
  }
  return video.audioM4a
    ? 'Original is the best sound. If a player cannot open it, choose M4A or MP3.'
    : inWordsOf(
        siteOf(video.id),
        'This video has no M4A sound. Grabmux will save it in its original format.',
      )
}

/** What can be chosen for the sound of this video, and what it means. */
export function soundChoices(video: Video, choice: QualityChoice) {
  // M4A is AAC as the site sends it. Only a video without it has to be converted for that.
  const missing: SoundKind = video.audioM4a ? 'aac' : 'm4a'
  const chosen: SoundKind = (choice.kind === 'audio' && choice.format) || 'original'
  return {
    formats: SOUND_KINDS.filter((kind) => kind !== missing).map((value) => ({
      value,
      label: nameOfKind(value),
    })),
    chosen: chosen === 'aac' && video.audioM4a ? 'm4a' : chosen,
    level: mp3LevelOf(choice),
    note: noteOf(video, choice),
  }
}

export function withSoundFormat(kind: SoundKind): QualityChoice {
  if (kind === 'mp3') return mp3(DEFAULT_MP3_LEVEL)
  return kind === 'original' ? { kind: 'audio' } : { kind: 'audio', format: kind }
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

/** Both can be heard before anything has happened. */
export const SOUND_CHOICES: { sound: Sound; label: string }[] = [
  { sound: 'saved', label: 'Play "Saved"' },
  { sound: 'needs-you', label: 'Play "Needs you"' },
]
export const SOUNDS_NOTE =
  'A short sound says that something was saved, and another one that Grabmux needs you. Neither is heard on Do not disturb, in a call, or while you watch a video here.'

export const SOUND_COVERS: { value: SoundCover; label: string }[] = [
  { value: 'whole', label: 'Whole picture' },
  { value: 'square', label: 'Cut to a square' },
  { value: 'none', label: 'None' },
]
export const COVER_NOTE =
  'Players show the picture of the video as the cover of the file. WebM files have no place for one, and YouTube often sends the original sound as WebM.'

/** What is written into each file, in one line. */
export function insideText({ fileDetails, chapters, soundCover, videoCover }: Settings): string {
  const names = [
    fileDetails && 'details',
    chapters && 'chapters',
    (videoCover || soundCover !== 'none') && 'cover',
  ].filter((name) => name !== false)
  const text = names.join(', ') || 'nothing'
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The parts of the page Settings, in their order. */
export const SETTINGS_GROUPS = ['Saving', 'Internet', 'App', 'Lists', 'Help'] as const
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number]
