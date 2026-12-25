import { z } from 'zod'
import { qualityChoiceSchema, qualityName, withContainer, type QualityChoice } from './quality'
import { languageName } from './language-names'
import { subtitleFormatSchema, usualLanguagesSchema } from './subtitles'
import type { UsualContainer } from './quality'

export const MAX_PRESETS = 20
export const PRESET_NAME_LENGTH = 40

const presetSchema = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/),
  name: z.string().trim().min(1).max(PRESET_NAME_LENGTH),
  /** Without a file type, the one from Settings. */
  quality: qualityChoiceSchema,
  /** Without them, what Settings say. */
  subtitles: z
    .object({ languages: usualLanguagesSchema, embed: z.boolean(), format: subtitleFormatSchema })
    .optional(),
})
/** Choices that the user has saved under a name. */
export type Preset = z.infer<typeof presetSchema>
export const presetsSchema = z.array(presetSchema).max(MAX_PRESETS)

/** Every installation begins with these. The user can change and delete them like all others. */
export const FIRST_PRESETS: readonly Preset[] = [
  { id: 'best', name: 'Best video', quality: { kind: 'best' } },
  { id: 'music', name: 'Music', quality: { kind: 'audio', format: 'mp3', level: 'high' } },
  { id: 'small', name: 'Small file', quality: { kind: 'resolution', resolution: 480 } },
]

/** The settings that decide how something is saved when the user chooses nothing. */
interface Usual {
  presets: readonly Preset[]
  defaultPreset: string | null
  defaultQuality: QualityChoice
  defaultContainer: UsualContainer
  subtitleLanguages: string[]
  embedSubtitles: boolean
  subtitleFormat: z.infer<typeof subtitleFormatSchema>
}

export const findPreset = (
  { presets }: Pick<Usual, 'presets'>,
  id: string | null | undefined,
): Preset | undefined => presets.find((preset) => preset.id === id)

/** What is saved with this preset, or without one with the usual choices from Settings. */
export function choiceOf(settings: Usual, preset = findPreset(settings, settings.defaultPreset)) {
  const { quality, subtitles } = preset ?? { quality: settings.defaultQuality }
  const container = ('container' in quality && quality.container) || settings.defaultContainer
  return {
    quality: withContainer(quality, container),
    subtitles: subtitles ?? {
      languages: settings.subtitleLanguages,
      embed: settings.embedSubtitles,
      format: settings.subtitleFormat,
    },
  }
}

/** The same in words. */
export function usualName(settings: Usual, preset = findPreset(settings, settings.defaultPreset)) {
  const name = qualityName(choiceOf(settings, preset).quality)
  return preset ? `${preset.name}, ${name}` : name
}

/** What is in a preset. Without a word about subtitles, they are those from Settings. */
export function presetText({ quality, subtitles }: Preset): string {
  if (!subtitles) return qualityName(quality)
  const names = subtitles.languages.map(languageName).join(' and ')
  return `${qualityName(quality)}, ${names ? `${names} subtitles` : 'no subtitles'}`
}
