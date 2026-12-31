import { isAtHome, targetIn, type Network, type Target } from '@shared/facts/send/send-address'
import { WAYS } from '@shared/facts/send/ways'
import { Closed, NOT_YET, type Asking } from './asking'
import { LineError, type Line, type Place } from './line'
import { NO_LINK, Problem, PROBLEMS } from './problems'
import type { SendOptions } from './sending'
import { VERSION, type CallOutput } from './wire'

const LOOK_AGAIN_MS = 3000
const LOOKS_FOR_CODE = 4
/** Whoever has made a network listens in it already. */
const LOOKS_IN_NETWORK = 2

/** A device that has answered, and the way that led to it. */
interface Found {
  target: Target
  place: Place
  hello: CallOutput<'hello'>
  /** Only if a network of the other phone was the way. */
  again?: Asking['again']
}

/** How the side that calls gets to the device that listens. */
export class Finding {
  constructor(
    private readonly options: SendOptions,
    private readonly line: Line,
    private readonly asking: Asking,
    /** Hears what the user should know about the connection. */
    private readonly note: (note: string | null) => void,
  ) {}

  /**
   * Finds the device whose code was read. Without a code, it looks for the PCs that it knows, until the user opens
   * sending on one of them. When the signal comes, it leaves the network that it has joined.
   */
  async find(turn: number, read: Target | undefined, link: AbortController): Promise<Found> {
    if (!read) return this.findKnown(turn)
    const inNetwork = await this.inNetwork(turn, read, link)
    if (typeof inNetwork === 'object') return inNetwork
    if (read.hosts.length === 0) throw new Problem(inNetwork ?? PROBLEMS.notFound)
    if (inNetwork) this.note(inNetwork)
    const found = await this.look(turn, [read], LOOKS_FOR_CODE)
    if (!found) throw new Problem(inNetwork ?? PROBLEMS.notFound)
    return found
  }

  private async findKnown(turn: number): Promise<Found> {
    const known = this.options.devices.addresses().flatMap((address) => targetIn(address) ?? [])
    const found = known.length > 0 && (await this.look(turn, known))
    // Reading the code opens it again.
    if (!found) throw new Closed()
    return found
  }

  /** Looks in the network that the other phone has made. If that does not work, it says why. */
  private async inNetwork(
    turn: number,
    { network, ...read }: Target,
    link: AbortController,
  ): Promise<Found | string | undefined> {
    if (!network || !this.line.join || !(WAYS.fast || WAYS.slow)) return undefined
    try {
      const { host, note } = await this.line.join(network, link.signal)
      this.asking.check(turn)
      // Whoever made the network says where it is, and that can be somebody else.
      if (!isAtHome(host)) throw new Problem(NO_LINK.failed)
      this.note(note)
      const found = await this.look(turn, [{ ...read, hosts: [host] }], LOOKS_IN_NETWORK)
      const again = () => this.again(network, read, link.signal)
      if (found) return { ...found, again }
      throw new Problem(NO_LINK.failed)
    } catch (error) {
      this.asking.check(turn)
      if (!(error instanceof Problem) || error.message === PROBLEMS.busy) throw error
      link.abort()
      return error.message
    }
  }

  /** The network can have ended, and the other phone makes the same one again. Its address there can be another one. */
  private async again(
    network: Network,
    { port, pin }: Target,
    signal: AbortSignal,
  ): Promise<Place | string> {
    try {
      const { host } = await this.line.join!(network, signal)
      return isAtHome(host) ? { host, port, pin } : NO_LINK.failed
    } catch (error) {
      if (error instanceof Problem) return error.message
      throw error
    }
  }

  private async look(turn: number, targets: Target[], most = Infinity): Promise<Found | undefined> {
    for (let looks = 1; ; looks++) {
      let isBusy = false
      const found = await Promise.any(
        targets.flatMap((target) =>
          target.hosts.map(async (host) => {
            const place = { host, port: target.port, pin: target.pin }
            const isKnown = this.options.devices.has(target.pin)
            const { name, kind } = this.options
            try {
              const hello = await this.asking.askAt(place, 'hello', {
                version: VERSION,
                name,
                kind,
                isKnown,
              })
              return { target, place, hello }
            } catch (error) {
              isBusy ||= error instanceof LineError && error.status === NOT_YET
              throw error
            }
          }),
        ),
      ).catch(() => undefined)
      this.asking.check(turn)
      if (found) return found
      if (looks === most && isBusy) throw new Problem(PROBLEMS.busy)
      if (looks === most) return undefined
      await this.asking.rest(turn, LOOK_AGAIN_MS)
    }
  }
}
