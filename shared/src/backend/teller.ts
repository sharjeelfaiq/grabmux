import { MOMENTS, type Sound } from '@shared/sounds'
import type { Notice } from './notices'
import type { BackendOptions } from './options'

/** Longer than each sound, so that two are never heard at once. */
const APART_MS = 1000
/** After so long, the user has gone on to something else, and the same problem is news again. */
const SAME_PROBLEM_MS = 10 * 60 * 1000

export type Tell = (notice: Notice | undefined) => void

/** Everything that the user hears of outside the window goes through here. */
export class Teller {
  private lastAt = -Infinity
  private lastProblem: Notice['problem']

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

  private soundOf({ moment, problem }: Notice): Sound | null {
    const sound = MOMENTS[moment]
    if (sound === null) return null
    const now = this.now()
    // The clock of the device may have been set back.
    const since = Math.abs(now - this.lastAt)
    const isKnown = problem !== undefined && problem === this.lastProblem
    if (since < APART_MS || (isKnown && since < SAME_PROBLEM_MS)) return null
    this.lastAt = now
    this.lastProblem = problem
    return sound
  }
}
