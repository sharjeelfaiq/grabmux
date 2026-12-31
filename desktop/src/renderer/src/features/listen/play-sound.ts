import { DEFAULT_SOUND, nameOnDevice, soundFile, type Sound } from '@shared/facts/app/sounds'
import { soundAddress } from '@shared/facts/watch/watch-address'
import { useAppStore } from '@shared/ui/app/app-store'
import { isHearing } from '@shared/ui/listen/listen-view'

const FILES = import.meta.glob<string>('../../../../../../shared/sounds/raw/*.ogg', {
  // Vite reads these words before anything runs, so they stand here as they are.
  eager: true,
  query: '?url',
  import: 'default',
})
const fileOf = (id: string, sound: Sound) =>
  FILES[`../../../../../../shared/sounds/raw/${soundFile(id, sound)}.ogg`]!

/** The files are as loud as those of phones. With this, they are about as loud as the usual sound of Windows. */
const OWN_VOLUME = 0.75

let playing: HTMLAudioElement | null = null
function play(address: string, volume = 1): Promise<void> {
  playing?.pause()
  playing = Object.assign(new Audio(address), { volume })
  return playing.play()
}

/**
 * Plays beside everything else, also while the window is hidden, and stops the one before. If this PC does not have
 * the sound, the usual one is heard. Without a loudspeaker nothing happens.
 */
export function playSound(sound: Sound, choice = chosenSound()): void {
  const name = nameOnDevice(choice)
  const usual = () => play(fileOf(DEFAULT_SOUND, sound), OWN_VOLUME)
  const isStopped = (problem: unknown) =>
    problem instanceof DOMException && problem.name === 'AbortError'
  const start = name ? play(soundAddress(name)) : play(fileOf(choice, sound), OWN_VOLUME)
  void start
    .catch((problem: unknown) => (name && !isStopped(problem) ? usual() : undefined))
    .catch(() => undefined)
}

const chosenSound = () => useAppStore.getState().settings?.notificationSound ?? DEFAULT_SOUND

/** For what has happened. It never disturbs what is watched or heard here. */
export const tellBySound = (sound: Sound): void => {
  if (!isHearing()) playSound(sound)
}
