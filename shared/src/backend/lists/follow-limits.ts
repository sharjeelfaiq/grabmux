import { MOST_A_DAY, MOST_GB_A_DAY } from '@shared/facts/lists/follow'
import type { KeptListStore } from '@shared/backend/database/kept-lists'

const GB = 1024 ** 3
/** Some sites do not say how large a video is. */
const UNKNOWN_BYTES = GB

/**
 * What Grabmux saves without the user has a highest number and size for each day, whatever a channel
 * publishes. All followed lists count together, also after a restart.
 */
export class FollowLimits {
  constructor(
    private readonly kept: Pick<KeptListStore, 'usedOn' | 'use'>,
    private readonly now: () => number = () => Date.now(),
  ) {}

  hasRoomFor(videos: number): boolean {
    return this.kept.usedOn(this.day).videos + videos <= MOST_A_DAY
  }

  countVideos(videos: number): void {
    this.kept.use(this.day, { videos, bytes: 0 })
  }

  /** Counts this download, or answers that it is too large for today. */
  takes(bytes: number | null): boolean {
    const size = Math.ceil(bytes ?? UNKNOWN_BYTES)
    if (this.kept.usedOn(this.day).bytes + size > MOST_GB_A_DAY * GB) return false
    this.kept.use(this.day, { videos: 0, bytes: size })
    return true
  }

  /** On the clock of the device. */
  private get day(): string {
    const now = new Date(this.now())
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
  }
}
