/** So many seconds lie between two looks. The last one repeats until the internet is back. */
const LOOK_AFTER_SECONDS = [5, 10, 20, 30, 60]
/** A video that lost it so often in a row, although it was there, has a problem of its own. */
const MOST_FALSE = 3

/**
 * Waits after a download has lost the internet. It asks for a tiny page of another site now and then, and
 * never for the video itself.
 */
export class LostInternet {
  private timer: ReturnType<typeof setTimeout> | undefined
  private looks = 0
  private isWaiting = false
  private isLooking = false
  /** How often each video lost it while everything else could be reached. */
  private readonly falseLosses = new Map<string, number>()

  constructor(
    private readonly isThere: () => Promise<boolean>,
    private readonly onBack: () => void,
  ) {}

  get isLost(): boolean {
    return this.isWaiting
  }

  /** A download could not reach its site. Answers false if waiting would not help it. */
  lose(videoId: string): boolean {
    const times = this.falseLosses.get(videoId) ?? 0
    if (times >= MOST_FALSE - 1) {
      this.falseLosses.delete(videoId)
      return false
    }
    // The first look decides whether it counts.
    if (!this.isWaiting) {
      this.isWaiting = true
      this.looks = 0
      void this.look(videoId)
    }
    return true
  }

  /** The user does not want to wait for the next look. */
  lookNow(): void {
    if (!this.isWaiting) return
    this.looks = 0
    void this.look()
  }

  close(): void {
    this.isWaiting = false
    clearTimeout(this.timer)
  }

  private async look(videoId?: string): Promise<void> {
    if (this.isLooking) return
    clearTimeout(this.timer)
    this.isLooking = true
    const isThere = await this.isThere().catch(() => false)
    this.isLooking = false
    if (!this.isWaiting) return
    if (videoId !== undefined) {
      if (isThere) this.falseLosses.set(videoId, (this.falseLosses.get(videoId) ?? 0) + 1)
      else this.falseLosses.delete(videoId)
    }
    if (isThere) {
      this.isWaiting = false
      return this.onBack()
    }
    const seconds = LOOK_AFTER_SECONDS[Math.min(this.looks, LOOK_AFTER_SECONDS.length - 1)]!
    this.looks++
    this.timer = setTimeout(() => void this.look(), seconds * 1000)
  }
}
