/** How long downloads that wait for the connection keep the system from stopping Grabmux. */
const WAIT_AWAKE_MS = 10 * 60 * 1000
/** A lost internet connection is often back within the hour, and the user did not choose to wait. */
const LOST_AWAKE_MS = 60 * 60 * 1000

interface Work {
  isWorking: boolean
  isWaiting: boolean
  /** It waits because the internet is gone. */
  isLost?: boolean
}

/**
 * Asks the system to let Grabmux work: the whole time while something is downloaded, and for some
 * minutes while downloads wait for a connection that costs no data.
 */
export class StayAwake {
  private hasWaitedLong = false
  private limit: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly keepAwake: (hasWork: boolean) => void) {}

  update({ isWorking, isWaiting, isLost }: Work): void {
    if (isWorking || !isWaiting) {
      clearTimeout(this.limit)
      this.limit = undefined
      this.hasWaitedLong = false
    } else {
      this.limit ??= setTimeout(
        () => {
          this.hasWaitedLong = true
          this.keepAwake(false)
        },
        isLost ? LOST_AWAKE_MS : WAIT_AWAKE_MS,
      )
    }
    this.keepAwake(isWorking || (isWaiting && !this.hasWaitedLong))
  }
}
