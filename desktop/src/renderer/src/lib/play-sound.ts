import needsYou from '../../../../../shared/sounds/raw/grabmux_needs_you.wav'
import saved from '../../../../../shared/sounds/raw/grabmux_saved.wav'
import type { Sound } from '@shared/sounds'

const FILES: Record<Sound, string> = { saved, 'needs-you': needsYou }

/** Plays beside everything else, also while the window is hidden. Without a loudspeaker nothing happens. */
export function playSound(sound: Sound): void {
  void new Audio(FILES[sound]).play().catch(() => undefined)
}
