import needsYou from '../../../../../../shared/sounds/raw/grabmux_needs_you.wav'
import saved from '../../../../../../shared/sounds/raw/grabmux_saved.wav'
import type { Sound } from '@shared/facts/app/sounds'
import { isHearing } from '@shared/ui/listen/listen-view'

const FILES: Record<Sound, string> = { saved, 'needs-you': needsYou }

/** Plays beside everything else, also while the window is hidden. Without a loudspeaker nothing happens. */
export function playSound(sound: Sound): void {
  void new Audio(FILES[sound]).play().catch(() => undefined)
}

/** For what has happened. It never disturbs what is watched or heard here. */
export const tellBySound = (sound: Sound): void => {
  if (!isHearing()) playSound(sound)
}
