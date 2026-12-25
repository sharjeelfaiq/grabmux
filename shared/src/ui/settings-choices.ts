import './grabmux'
import type { SessionReply } from '@shared/api'
import { containerSchema, type QualityChoice } from '@shared/quality'
import type { Theme } from '@shared/theme'
import { create } from 'zustand'

/** The choices on the page Settings that both apps have. */
export const RESOLUTION_CHOICES: QualityChoice[] = [2160, 1440, 1080, 720, 480, 360].map(
  (resolution) => ({ kind: 'resolution', resolution }),
)
export const AUDIO_CHOICES: QualityChoice[] = [{ kind: 'audio' }, { kind: 'audio', format: 'm4a' }]

/** For a video that was not read yet. */
const GENERAL_CHOICES: QualityChoice[] = [
  { kind: 'compatible' },
  { kind: 'best' },
  ...RESOLUTION_CHOICES,
  ...AUDIO_CHOICES,
]

/** Also with a resolution that is not among the usual ones. */
export const generalChoices = (chosen: QualityChoice): QualityChoice[] =>
  GENERAL_CHOICES.some((choice) => qualityValue(choice) === qualityValue(chosen))
    ? GENERAL_CHOICES
    : [...GENERAL_CHOICES, chosen]

/** A name for each of them that a list can use as its value. */
export function qualityValue(choice: QualityChoice): string {
  if (choice.kind === 'resolution') return `${choice.resolution}`
  return choice.kind === 'audio' && choice.format ? choice.format : choice.kind
}

export const CONTAINER_CHOICES = containerSchema.options.map((value) => ({
  value,
  label: value.toUpperCase(),
}))

export const SOUND_CHOICES = [
  { value: 'original', label: 'Original' },
  { value: 'm4a', label: 'M4A' },
] as const

export const themeChoices = (system: string): { value: Theme; label: string }[] => [
  { value: 'system', label: system },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export const ON_OR_OFF = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
]

interface SavedSession {
  session: SessionReply | null
  hasFailed: boolean
  load: () => Promise<void>
  remove: () => Promise<void>
}

/** The saved sign-in on one opened Settings page, so each page makes its own. */
export const createSavedSession = () =>
  create<SavedSession>((set) => ({
    session: null,
    hasFailed: false,
    load: async () => set({ session: await grabmux.getSession() }),
    remove: async () => {
      try {
        set({ session: await grabmux.deleteSession() })
      } catch {
        set({ hasFailed: true })
      }
    },
  }))
