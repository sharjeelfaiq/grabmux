import { FUNCTIONS } from '@shared/facts/app/functions'
import type { Video } from '@shared/api'
import { extrasText } from '@shared/facts/video/extras'
import { findPreset } from '@shared/facts/video/preset'
import { upTo } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'
import { canSplit, countFiles } from '@shared/facts/parts/split'
import { useAppStore } from '@shared/ui/app/app-store'
import type { Choices } from './choices'
import { isAlone } from './extra-choices'
import { nameChoices, nameFor } from '@shared/ui/files/name-choices'
import { partChoices } from '@shared/ui/parts/part-choices'
import { hasWishes, moreChoices } from './picture-choices'
import { songChoices } from '@shared/ui/files/song-choices'
import { soundList } from './sound-choices'
import { SPLIT_LABEL, splitIn } from '@shared/ui/parts/split-choices'
import { subtitlesText, subtitleWords } from '@shared/ui/text/subtitle-choices'

/** What can be chosen behind Options, one step for each. */
export const OPTION_TITLES = {
  preset: 'Preset',
  subtitles: 'Subtitles',
  sound: 'Language of the sound',
  part: FUNCTIONS.part.name,
  name: 'Name',
  song: 'Title and artist',
  type: 'File type',
  size: FUNCTIONS.sizeLimit.name,
  split: SPLIT_LABEL,
  extras: FUNCTIONS.extras.name,
} as const
export type OptionStep = keyof typeof OPTION_TITLES

interface Option {
  step: OptionStep
  name: string
  /** What is chosen now. */
  value: string
  /** The video has nothing to choose here. */
  isFixed: boolean
}

interface OptionsFor {
  /** Several videos have no subtitles, no title and no part in common. */
  hasSubtitles: boolean
  hasSeveralParts: boolean
}

/** Everything about a video that is seldom chosen. What it does not have is left out. */
export function videoOptions(
  video: Video,
  choices: Choices,
  { hasSubtitles, hasSeveralParts }: OptionsFor,
) {
  const isOnlyFiles = isAlone(choices, video)
  const hasPicture = !isOnlyFiles && choices.quality.kind !== 'audio' && !video.isLive
  const more = moreChoices(video, choices)
  const part = partChoices(video, choices, hasSeveralParts)
  const split = isOnlyFiles || video.isLive ? null : splitIn(video, choices)
  const song = hasSubtitles ? songChoices(video, choices) : null
  const extras = extrasText(choices.extras)
  const found: Partial<Record<OptionStep, string | false | null>> = {
    preset: presetText(choices),
    subtitles: hasSubtitles && !isMusic(siteOf(video.id)) && subtitlesText(video, choices),
    sound: !isOnlyFiles && video.sounds && soundList(video, choices).text,
    part: hasSubtitles && !isOnlyFiles && part.text,
    name: hasSubtitles && !video.isPhoto && nameChoices(video, choices)?.text,
    song: song?.text,
    type: hasPicture && more.typeText,
    size: hasPicture && (choices.maxMb === null ? 'Any size' : upTo(choices.maxMb)),
    split:
      hasSubtitles &&
      !isOnlyFiles &&
      !video.isLive &&
      canSplit(video.chapters) &&
      (split ? (split.problem ?? countFiles(split.files)) : 'Off'),
    extras: !video.isLive && (extras || 'Nothing'),
  }
  const rows = (Object.keys(OPTION_TITLES) as OptionStep[]).flatMap((step): Option[] => {
    const value = found[step]
    const isFixed = step === 'subtitles' && video.subtitles.length === 0
    return value ? [{ step, name: OPTION_TITLES[step], value, isFixed }] : []
  })
  const preset = presetOf(choices)
  /** What differs from the usual, and the two things that people look for. */
  const words = [
    preset,
    found.subtitles && subtitleWords(video, choices),
    found.part && (part.problem ?? part.text),
    found.sound && choices.sounds.length > 0 && found.sound,
    found.name && nameFor(choices, video) !== undefined && 'Own name',
    found.type && isOwnType(choices) && more.typeText,
    found.size && choices.maxMb !== null && found.size,
    split && found.split,
    extras || null,
  ].filter((word) => typeof word === 'string')
  return {
    rows,
    /** In one line, for the panel of the video. */
    text:
      words.map((word, index) => (index === 0 ? word : lowerFirst(word))).join(', ') ||
      'The usual ones',
  }
}

const isOwnType = (choices: Choices) =>
  hasWishes({ ...choices, maxMb: null }) ||
  (choices.quality.kind !== 'compatible' &&
    choices.container !== useAppStore.getState().settings?.defaultContainer)

/** Not of names, like MP4 or English. */
const lowerFirst = (word: string) =>
  /^(Whole|No|Up|Choose) /.test(word) ? word.charAt(0).toLowerCase() + word.slice(1) : word

const presetOf = ({ preset, isChanged }: Choices): string | null => {
  const { settings } = useAppStore.getState()
  return isChanged || !settings ? null : (findPreset(settings, preset)?.name ?? null)
}
const presetText = (choices: Choices) =>
  choices.isChanged ? 'Own choices' : (presetOf(choices) ?? 'None')
