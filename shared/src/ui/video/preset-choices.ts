import type { Settings, Video } from '@shared/api'
import {
  CONTAINER_NAMES,
  isVideoChoice,
  ONLY_SOUND,
  qualityName,
  withOwnPieces,
  withPicture,
  type QualityChoice,
} from '@shared/facts/video/quality'
import {
  choiceOf,
  findPreset,
  FIRST_PRESETS,
  MAX_PRESETS,
  type Preset,
} from '@shared/facts/video/preset'
import { languagesText, wantedSounds } from '@shared/facts/video/sound-languages'
import { canSplit } from '@shared/facts/parts/split'
import { MAX_USUAL_LANGUAGES } from '@shared/facts/text/subtitles'
import { useAppStore } from '@shared/ui/app/app-store'
import { chosenIn, type Choices } from './choices'
import { moreChoices } from './picture-choices'
import {
  AUDIO_CHOICES,
  qualityValue,
  RESOLUTION_CHOICES,
} from '@shared/ui/settings/settings-choices'

const NOT_SAVED = 'The preset could not be saved. Try again.'
export const TOO_MANY = `Grabmux keeps up to ${MAX_PRESETS} presets. Delete one in Settings first.`

const sameName = (one: string, other: string) =>
  one.trim().toLowerCase() === other.trim().toLowerCase()

/** For a preset that the user has made. */
export const newPresetId = () => `own-${Date.now().toString(36)}`

/** Replaces the presets. Answers with a problem or null. */
export const setPresets = (presets: Preset[]): Promise<string | null> => {
  const { settings, setPresets } = useAppStore.getState()
  const isLeft = presets.some(({ id }) => id === settings?.defaultPreset)
  return setPresets(presets, isLeft ? undefined : null).then(
    () => null,
    () => NOT_SAVED,
  )
}

/** What of these choices is of use for other videos too. */
export function generalOf(choices: Choices): Omit<Preset, 'id' | 'name'> {
  const { quality, subtitles } = chosenIn(choices)
  const { split, keepsSponsors } = quality
  const picture = { ...choices.picture }
  delete picture.version
  const codes = choices.languages.map((id) => /^[a-z]{2,3}(?![a-z])/i.exec(id)?.[0].toLowerCase())
  const languages = [...new Set(codes.filter((code) => code !== undefined))]
  return {
    quality: withOwnPieces(withPicture(quality, picture), {
      // The chapters that the user left out belong to this video.
      split: split && (split.keepsWhole ? { keepsWhole: true } : {}),
      keepsSponsors,
      extras: quality.extras,
    }),
    subtitles: {
      languages: languages.slice(0, MAX_USUAL_LANGUAGES),
      embed: subtitles?.embed ?? choices.embedSubtitles,
      format: subtitles?.format ?? choices.subtitleFormat,
    },
  }
}

/** What the video lacks, as far as no other place on the page says so. */
export function presetNotes(video: Video, choices: Choices): string[] {
  const { settings } = useAppStore.getState()
  if (!settings || choices.isChanged) return []
  const { quality } = choiceOf(settings, findPreset(settings, choices.preset))
  const { found, missing } = wantedSounds(video.sounds ?? [], quality.sounds ?? [])
  const { container } = choices
  const holds = moreChoices(video, choices).containers?.some(({ value }) => value === container)
  return [
    quality.split &&
      !canSplit(video.chapters) &&
      'This video has no chapters, so it is saved as one file.',
    missing.length > 0 &&
      `This video has no ${languagesText(missing)} sound. Grabmux uses ${found.length > 0 ? 'the other languages' : 'its usual sound'}.`,
    isVideoChoice(choices.quality) &&
      holds === false &&
      `${CONTAINER_NAMES[container]} cannot hold this video as it is. Grabmux will save it as ${container === 'webm' ? 'MKV' : 'MP4'}.`,
  ].filter((note) => typeof note === 'string')
}

/** Another preset, or other choices for the one with this name. Answers with a problem or null. */
export async function savePreset(choices: Choices, typed: string): Promise<string | null> {
  const name = typed.trim()
  const presets = useAppStore.getState().settings?.presets ?? []
  const present = presets.find((one) => sameName(one.name, name))
  if (!present && presets.length >= MAX_PRESETS) return TOO_MANY
  const id = present?.id ?? newPresetId()
  const saved = { ...generalOf(choices), id, name }
  const problem = await setPresets(
    present ? presets.map((one) => (one === present ? saved : one)) : [...presets, saved],
  )
  if (!problem) choices.savedAs(id)
  return problem
}

/** What the choices are for. */
export interface ChoicesFor {
  video?: Video | null
  /** Several videos, or none that was read. */
  isGeneral?: boolean
  /** Of a site that has no pictures to choose. */
  isOnlySound?: boolean
}

/** What the user can do with a name for the choices. */
function nameForm(choices: Choices, name: string) {
  const presets = useAppStore.getState().settings?.presets ?? []
  const { nameChoices } = choices
  const replaced = presets.find((one) => sameName(one.name, name))?.name
  return {
    note: replaced === undefined ? null : `These choices replace those of ${replaced}.`,
    button: replaced === undefined ? 'Save preset' : 'Replace preset',
    canSave: name.trim() !== '',
    change: (name: string) => nameChoices({ name, problem: null }),
    save: async () => {
      const problem = await savePreset(choices, name)
      if (problem) nameChoices({ name, problem })
    },
    cancel: () => nameChoices(null),
  }
}
export type NameForm = NonNullable<ReturnType<typeof usePresets>['form']>

/** The presets beside the quality, and what can be done with the choices as a whole. */
export function usePresets(choices: Choices, { video, isGeneral, isOnlySound }: ChoicesFor) {
  const settings = useAppStore((state) => state.settings)
  const { preset, isChanged, startWith, naming, nameChoices } = choices
  const presets = settings?.presets ?? []
  const about = { video: isGeneral ? null : video, sound: soundFor(video, isOnlySound) }
  return {
    rows: presets.map((one) => ({
      id: one.id,
      name: one.name,
      isChosen: !isChanged && one.id === preset,
      choose: () => startWith(one, about),
    })),
    /** The usual choices from Settings. Nothing when those are a preset themselves. */
    none: settings?.defaultPreset
      ? null
      : { isChosen: !isChanged && !preset, choose: () => startWith(null, about) },
    notes: video && !isGeneral ? presetNotes(video, choices) : [],
    canSave: isChanged && !naming,
    /** Nothing when these are the usual choices. */
    reset:
      isChanged || preset !== (settings?.defaultPreset ?? null)
        ? () => startWith(null, about)
        : null,
    /** Begins with the name of the preset that the user has changed. */
    beginNaming: () =>
      nameChoices({ name: presets.find(({ id }) => id === preset)?.name ?? '', problem: null }),
    /** Nothing while the user is not giving a name. */
    form: isChanged && naming ? { ...naming, ...nameForm(choices, naming.name) } : null,
  }
}

const soundFor = (video: Video | null | undefined, isOnlySound = false) =>
  video ?? (isOnlySound ? ONLY_SOUND : undefined)

export const PRESETS_NOTE =
  'Choices under a name, for a video or a list. To make a new one, change the choices of a video and press Save as preset. One of them can also be your default quality.'

/** Those of a new installation that the user has deleted. */
export const firstPresetsMissing = (presets: readonly Preset[]): Preset[] =>
  FIRST_PRESETS.filter(({ id }) => !presets.some((preset) => preset.id === id))

const PRESET = 'preset-'

/** What a video gets when the user chooses nothing: one quality or a preset. */
export function defaultChoices({ presets, defaultPreset, defaultQuality }: Settings) {
  const { setDefaultPreset, setDefaultQuality } = useAppStore.getState()
  const preset = findPreset({ presets }, defaultPreset)
  return {
    value: preset ? `${PRESET}${preset.id}` : qualityValue(defaultQuality),
    options: [
      ...DEFAULT_QUALITIES.map((one) => ({ value: qualityValue(one), label: qualityName(one) })),
      ...presets.map(({ id, name }) => ({ value: `${PRESET}${id}`, label: `Preset: ${name}` })),
    ],
    choose: (value: string) => {
      if (value.startsWith(PRESET)) return void setDefaultPreset(value.slice(PRESET.length))
      const picked = DEFAULT_QUALITIES.find((one) => qualityValue(one) === value)
      if (picked) void setDefaultQuality(picked)
    },
  }
}
const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  { kind: 'compatible' },
  ...AUDIO_CHOICES,
]
