import { create } from 'zustand'
import type { DeviceSounds, Settings, Silence } from '@shared/api'
import {
  DEFAULT_SOUND,
  deviceSound,
  nameOnDevice,
  OWN_SOUNDS,
  SOUND_NAMES,
  type Sound,
} from '@shared/facts/app/sounds'
import { useAppStore } from '@shared/ui/app/app-store'

/** Both can be heard before anything has happened. */
export const SOUND_CHOICES: { sound: Sound; label: string }[] = (
  Object.keys(SOUND_NAMES) as Sound[]
).map((sound) => ({ sound, label: `Play "${SOUND_NAMES[sound]}"` }))

export const SOUNDS_NOTE =
  'A short sound says that something was saved, and another one that something failed or that Grabmux needs you. Neither is heard on Do not disturb, in a call, or while you watch a video here.'

const SILENT: Record<Silence, string> = {
  call: 'You are in a call, so nothing is heard now.',
  'do-not-disturb': 'Do not disturb is on, so nothing is heard now.',
  ringer: 'This phone is on silent or vibrate, so nothing is heard now.',
  volume: 'The volume for notifications is at zero, so nothing is heard now.',
}

const outsideWords = ({ sound, name }: DeviceSounds['outside'][number]) =>
  name === null
    ? `${SOUND_NAMES[sound]} is silent in Android's settings, and stays so.`
    : `For ${SOUND_NAMES[sound]}, you chose "${name}" in Android's settings. It is heard until you press a sound here.`

interface SoundRow {
  value: string
  name: string
  isDefault?: boolean
}
const OWN_ROWS: SoundRow[] = OWN_SOUNDS.map(({ id, name }) => ({
  ...{ value: id, name },
  ...(id === DEFAULT_SOUND && { isDefault: true }),
})).sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault))

const nameOfChoice = (choice: string) =>
  nameOnDevice(choice) ?? OWN_SOUNDS.find(({ id }) => id === choice)?.name

/** What has to be said about the choice, as far as it is known already. */
function wordsAbout({ notificationSound, sounds }: Settings, state: DeviceSounds | null) {
  const name = nameOnDevice(notificationSound)
  const isMissing = name !== null && state && !state.device.includes(name)
  const usual = nameOfChoice(DEFAULT_SOUND)
  return [
    isMissing && `"${name}" is not on this device, so "${usual}" is heard.`,
    name !== null && !isMissing && 'This is one sound, so it is heard for both.',
    !sounds && 'Sounds are off, so you hear them only here.',
    ...(state?.outside ?? []).map(outsideWords),
    state?.silence && SILENT[state.silence],
  ].filter((words) => !!words) as string[]
}

const useDeviceSounds = create<{ state: DeviceSounds | null; look: () => Promise<void> }>(
  (set) => ({
    state: null,
    look: async () => set({ state: await grabmux.lookAtSounds() }),
  }),
)

/** Only the newest press may still be heard after a wait. */
let pressed = 0

/** The list from which the sound is chosen. Each app plays it in its own way. */
export function useSoundChoice(settings: Settings, play: (sound: Sound, choice: string) => void) {
  const { state, look } = useDeviceSounds()
  const chosen = settings.notificationSound
  const hear = async (sound: Sound, choice = chosen) => {
    const mine = ++pressed
    if (!state?.silence) play(sound, choice)
    // What is known may be old. Only a device that was silent makes the sound wait for the answer.
    await look()
    const isSilent = useDeviceSounds.getState().state?.silence
    if (state?.silence && !isSilent && mine === pressed) play(sound, choice)
  }
  return {
    ...{ chosen, look, hear },
    own: OWN_ROWS,
    device: (state?.device ?? []).map((name): SoundRow => ({ value: deviceSound(name), name })),
    words: wordsAbout(settings, state),
    choose: async (choice: string) => {
      void hear('saved', choice)
      useAppStore.setState({ settings: await grabmux.chooseSound({ choice }) })
      await look()
    },
  }
}

/** What stands in the line of the setting. */
export const soundName = (settings: Settings): string | undefined =>
  nameOfChoice(settings.notificationSound)
