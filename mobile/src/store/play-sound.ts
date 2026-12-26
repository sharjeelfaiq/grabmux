import type { Sound } from '@shared/sounds'
import { isWatching } from '@shared/ui/watch-store'
import engine from '../../modules/grabmux-engine'

/** Android keeps it quiet when the phone is, or during a call. */
export const playSound = (sound: Sound): void => void engine.playSound(sound).catch(() => undefined)

/** For what has happened. It never disturbs a video that is being watched here. */
export const tellBySound = (sound: Sound): void => {
  if (!isWatching()) playSound(sound)
}
