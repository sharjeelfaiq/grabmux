import type { Sound } from '@shared/facts/app/sounds'
import { isHearing } from '@shared/ui/listen/listen-view'
import engine from '../../../modules/grabmux-engine'

/** Without a choice, it is the one of a notification. Android keeps it quiet when the phone is, or during a call. */
export const playSound = (sound: Sound, choice: string | null = null): void =>
  void engine.playSound(sound, choice).catch(() => undefined)

/** For what has happened. It never disturbs what is watched or heard here. */
export const tellBySound = (sound: Sound): void => {
  if (!isHearing()) playSound(sound)
}
