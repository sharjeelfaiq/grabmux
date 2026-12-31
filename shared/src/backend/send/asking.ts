import { LineError, type Line, type Place } from './line'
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
  private heardAt = 0

  constructor(
    private readonly line: Line,
    private readonly pause: (ms: number) => Promise<void>,
    /** Hears that it is lost, and that it is tried again. */
    private readonly lost: () => void,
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
        if (!isLost || Date.now() - this.heardAt > PATIENCE_MS) throw error
        this.lost()
        await this.rest(turn)
      }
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
