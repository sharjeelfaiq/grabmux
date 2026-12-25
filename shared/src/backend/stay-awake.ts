/** How long downloads that wait for the connection keep the system from stopping Grabmux. */
const WAIT_AWAKE_MS = 10 * 60 * 1000

/**
 * Asks the system to let Grabmux work: the whole time while something is downloaded, and for some
 * minutes while downloads wait for a connection that costs no data.
 */
export class StayAwake {
  private hasWaitedLong = false
  private limit: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly keepAwake: (hasWork: boolean) => void) {}

  update({ isWorking, isWaiting }: { isWorking: boolean; isWaiting: boolean }): void {
    if (isWorking || !isWaiting) {
      clearTimeout(this.limit)
      this.limit = undefined
      this.hasWaitedLong = false
    } else {
      this.limit ??= setTimeout(() => {
        this.hasWaitedLong = true
        this.keepAwake(false)
      }, WAIT_AWAKE_MS)
    }
    this.keepAwake(isWorking || (isWaiting && !this.hasWaitedLong))
  }
}
