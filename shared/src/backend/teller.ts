import { MOMENTS, type Sound } from '@shared/sounds'
import type { Notice } from './notices'
import type { BackendOptions } from './options'

/** Longer than each sound, so that two are never heard at once. */
const APART_MS = 1000

export type Tell = (notice: Notice | undefined) => void

/** Everything that the user hears of outside the window goes through here. */
export class Teller {
  private lastAt = -Infinity

  constructor(
    private readonly options: Pick<BackendOptions, 'settings' | 'notify'>,
    /** Replaced in tests. */
    private readonly now: () => number = Date.now,
  ) {}

  tell: Tell = (notice) => {
    if (!notice) return
    const mayShow = this.options.settings.get().notifications
    this.options.notify(notice, { sound: this.soundOf(notice), mayShow })
  }

  private soundOf({ moment }: Notice): Sound | null {
    const sound = MOMENTS[moment]
    const now = this.now()
    if (sound === null || Math.abs(now - this.lastAt) < APART_MS) return null
    this.lastAt = now
    return sound
  }
}
