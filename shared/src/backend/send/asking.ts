import { SEND_LOST } from '@shared/facts/send/send-texts'
import { GONE_MS } from './door'
import { LineError, type Line, type Place } from './line'
import { NO_LINK } from './problems'
import { calls, type CallInput, type CallName, type CallOutput } from './wire'

/** The user has closed it. */
export class Closed extends Error {}

const ASK_AGAIN_MS = 1000
/** So often the PC hears something from a phone that is busy with a large file. */
const SIGN_MS = 10_000
/** For so long, the phone tries to go on after the connection was lost. */
const PATIENCE_MS = 60_000
/** The PC is still busy with what was lost, so this can work a moment later. */
export const NOT_YET = 409

/** What this device asks the other one, also after the connection was lost for a moment. */
export class Asking {
  /** Each opening has its own, and an old one ends by itself. */
  turn = 0
  place: Place | undefined
  /**
   * Goes into the network of the other phone once more, and answers with the way to it or with the reason why not. It is
   * only there if that network has led to the other phone.
   */
  again: (() => Promise<Place | string>) | undefined
  private heardAt = 0

  constructor(
    private readonly line: Line,
    private readonly pause: (ms: number) => Promise<void>,
    /** Hears what the user should read while it is lost. */
    private readonly lost: (text: string) => void,
  ) {}

  /** The other device has just said something. */
  heard(): void {
    this.heardAt = Date.now()
  }

  check(turn: number): void {
    if (turn !== this.turn) throw new Closed()
  }

  async rest(turn: number, ms = ASK_AGAIN_MS): Promise<void> {
    await this.pause(ms)
    this.check(turn)
  }

  ask<N extends CallName>(name: N, input: CallInput<N>, turn: number): Promise<CallOutput<N>> {
    return this.lasting(turn, (place) => this.askAt(place, name, input))
  }

  async askAt<N extends CallName>(
    place: Place,
    name: N,
    input: CallInput<N>,
  ): Promise<CallOutput<N>> {
    const text = await this.line.call(place, name, JSON.stringify(input))
    return calls[name].output.parse(JSON.parse(text)) as CallOutput<N>
  }

  /** Tries again after a lost connection, and goes on where it ended. */
  async lasting<T>(turn: number, work: (place: Place) => Promise<T>): Promise<T> {
    for (;;) {
      this.check(turn)
      try {
        const done = await work(this.place!)
        this.check(turn)
        this.heard()
        return done
      } catch (error) {
        this.check(turn)
        const isLost =
          error instanceof LineError && (error.status === null || error.status === NOT_YET)
        if (!isLost || this.isQuietFor(PATIENCE_MS)) throw error
        this.lost(SEND_LOST)
        await this.rest(turn)
        if (error.status === null) await this.goBack(turn, error)
      }
    }
  }

  private isQuietFor(ms: number): boolean {
    return Date.now() - this.heardAt > ms
  }

  private async goBack(turn: number, error: LineError): Promise<void> {
    while (this.again) {
      const way = await this.again()
      this.check(turn)
      if (typeof way !== 'string') {
        this.place = way
        return
      }
      // A phone that was put away can go on as soon as it is back, as long as the other one waits for it.
      const isAway = way === NO_LINK.away
      if (this.isQuietFor(isAway ? GONE_MS : PATIENCE_MS)) throw error
      // The other phone may have been put away as well. Then its network is not there.
      this.lost(isAway || way === NO_LINK.far ? NO_LINK.away : SEND_LOST)
      await this.rest(turn)
    }
  }

  /** The PC would think that this phone is gone while it works on a large file. */
  async withSigns<T>(work: Promise<T>): Promise<T> {
    const sign = () => {
      if (this.place) void this.askAt(this.place, 'wanted', {}).catch(() => undefined)
    }
    const timer = setInterval(sign, SIGN_MS)
    return work.finally(() => clearInterval(timer))
  }
}
