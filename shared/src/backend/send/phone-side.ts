import { SEND_LOST } from '@shared/facts/send/send-texts'
import { addressFor, targetIn, type Target } from '@shared/facts/send/send-address'
import { LineError, type Line, type Place } from './line'
import { ON_PHONE } from './problems'
import { itemsOf, Sending, type SendOptions } from './sending'
import {
  calls,
  digitsOf,
  newNumber,
  promiseOf,
  VERSION,
  type CallInput,
  type CallName,
  type CallOutput,
} from './wire'

/** Shown to the user. */
class Problem extends Error {}
/** The user has closed it. */
class Closed extends Error {}

/** A file is there, and its checksum is worked out. */
const CHECKING = { step: 'moving', moving: null, problem: null } as const

const LOOK_AGAIN_MS = 3000
const LOOKS_FOR_CODE = 4
const ASK_AGAIN_MS = 1000
/** So often the PC hears something from a phone that is busy with a large file. */
const SIGN_MS = 10_000
/** For so long, the phone tries to go on after the connection was lost. */
const PATIENCE_MS = 60_000
/** The PC is still busy with what was lost, so this can work a moment later. */
const NOT_YET = 409
const FULL = 507

/** The side of the phone. It looks for the PC and does all the asking. */
export class PhoneSide extends Sending {
  /** Each opening has its own, and an old one ends by itself. */
  private turn = 0
  private place: Place | undefined
  private heardAt = 0

  constructor(
    options: SendOptions,
    private readonly line: Line,
    private readonly pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
  ) {
    super(options)
  }

  protected async begin(address: string | undefined): Promise<void> {
    const turn = ++this.turn
    const read = address === undefined ? undefined : targetIn(address)
    if (address !== undefined && !read) return this.fail(ON_PHONE.notACode)
    void this.run(turn, read).catch((error: unknown) => {
      if (turn !== this.turn || error instanceof Closed) return
      this.leave()
      this.fail(this.reasonFor(error))
    })
  }

  protected async stop(): Promise<void> {
    this.turn++
    this.line.stop()
    this.leave()
  }

  /** The PC should not wait for this phone. Nobody waits for the answer. */
  private leave(): void {
    const { place } = this
    this.place = undefined
    if (place) void this.line.call(place, 'end', '{}').catch(() => undefined)
  }

  private reasonFor(error: unknown): string {
    if (error instanceof Problem) return error.message
    if (!(error instanceof LineError) || error.status === null) return ON_PHONE.gone
    if (error.status === 'full') return ON_PHONE.noRoom
    return error.status === FULL ? ON_PHONE.pcFull : ON_PHONE.refused
  }

  private async run(turn: number, read: Target | undefined): Promise<void> {
    const { devices, name } = this.options
    const isMeant = read && (devices.has(read.pin) || (await this.isMeant(turn, read)))
    this.change({ step: isMeant ? 'looking' : 'code', device: null })
    const { target, place, hello } = await this.find(turn, isMeant ? read : undefined)
    this.place = place
    this.heardAt = Date.now()
    if (hello.version !== VERSION) throw new Problem(ON_PHONE.otherVersion)
    this.change({ device: hello.name })
    // The PC cannot decide that alone: a false one would say that they know each other.
    if (!hello.isPaired || !devices.has(place.pin)) await this.pair(turn, place)
    // Tomorrow the PC is probably still there.
    devices.use({ id: place.pin, name: hello.name || name, address: addressFor(target) })
    await this.exchange(turn)
    // Everything is done, so nothing is lost if the PC does not hear it.
    await this.askAt(place, 'end', {}).catch(() => undefined)
    this.check(turn)
    this.place = undefined
    this.change({ step: 'done', moving: null })
  }

  /** Any website can open such an address, so no unknown PC hears of this phone before a yes. */
  private async isMeant(turn: number, { hosts }: Target): Promise<boolean> {
    const isMeant = await this.question({ step: 'connect', device: hosts[0]! })
    this.check(turn)
    return isMeant
  }

  private check(turn: number): void {
    if (turn !== this.turn) throw new Closed()
  }

  private async rest(ms: number, turn: number): Promise<void> {
    await this.pause(ms)
    this.check(turn)
  }

  /** Without a code, it looks for the PCs that it knows, until the user opens sending on one of them. */
  private async find(turn: number, read: Target | undefined) {
    const known = this.options.devices.addresses().flatMap((address) => targetIn(address) ?? [])
    const targets = read ? [read] : known
    for (let looks = 1; targets.length > 0; looks++) {
      let isBusy = false
      const found = await Promise.any(
        targets.flatMap((target) =>
          target.hosts.map(async (host) => {
            const place = { host, port: target.port, pin: target.pin }
            const isKnown = this.options.devices.has(target.pin)
            const { name } = this.options
            try {
              const hello = await this.askAt(place, 'hello', { version: VERSION, name, isKnown })
              return { target, place, hello }
            } catch (error) {
              isBusy ||= error instanceof LineError && error.status === NOT_YET
              throw error
            }
          }),
        ),
      ).catch(() => undefined)
      this.check(turn)
      if (found) return found
      if (read && looks === LOOKS_FOR_CODE)
        throw new Problem(isBusy ? ON_PHONE.busy : ON_PHONE.notFound)
      await this.rest(LOOK_AGAIN_MS, turn)
    }
    // Reading the code opens it again.
    throw new Closed()
  }

  private async pair(turn: number, { pin }: Place): Promise<void> {
    const number = await newNumber()
    const promise = await promiseOf(number)
    const { number: pcNumber } = await this.ask('pair-begin', { promise }, turn)
    await this.ask('pair-open', { number }, turn)
    const pair = { phone: await this.line.me(), pc: pin, phoneNumber: number, pcNumber }
    const digits = await digitsOf(pair)
    const user: { says: boolean | null } = { says: null }
    void this.question({ step: 'compare', digits }).then((yes) => {
      user.says = yes
      if (yes && turn === this.turn) this.change({ step: 'wait', digits: null })
    })
    for (;;) {
      const { says } = user
      const { state } = await this.ask('pair-answer', { yes: says }, turn)
      if (state === 'no' || says === false) throw new Problem(ON_PHONE.notPaired)
      if (state === 'yes' && says) return
      await this.rest(ASK_AGAIN_MS, turn)
    }
  }

  /** Both tell what they want to send, and both users decide. */
  private async exchange(turn: number): Promise<void> {
    const going = this.outbox.items.map(({ offered }) => offered)
    const { items } = await this.ask('offer', { items: going }, turn)
    let mine: boolean | undefined = items.length > 0 ? undefined : false
    let theirs: boolean | undefined = going.length > 0 ? undefined : false
    if (items.length > 0) {
      const problem = await this.inbox.open(items)
      if (problem) throw new Problem(problem)
      void this.question({ step: 'ask', coming: itemsOf(items) }).then((yes) => {
        mine = yes
        if (turn === this.turn) this.change({ step: 'wait', ...(!yes && { coming: [] }) })
      })
    } else this.change({ step: 'wait' })
    while (mine === undefined || theirs === undefined) {
      const { state } = await this.ask('wanted', {}, turn)
      if (state !== 'waiting') theirs ??= state === 'yes'
      if (mine === undefined || theirs === undefined) await this.rest(ASK_AGAIN_MS, turn)
    }
    if (theirs) for (const item of going.keys()) await this.push(item, turn)
    if (mine) for (const item of items.keys()) await this.pull(item, turn)
    if (going.length > 0 && !theirs && !mine) throw new Problem(ON_PHONE.notWanted)
  }

  private async push(item: number, turn: number): Promise<void> {
    const sums: string[] = []
    for (const file of this.outbox.items[item]!.files.keys()) {
      const { file: path, bytes: total, title } = this.outbox.file(item, file)!
      await this.lasting(turn, async (place) => {
        const { bytes: from } = await this.askAt(place, 'have', { item, file })
        if (from >= total) return
        const moved = this.hear(turn, title, total, false)
        await this.line.put(place, `${item}/${file}`, { file: path, from, total, moved })
      })
      this.change(CHECKING)
      sums.push(await this.withSigns(this.options.sumOf(path)))
      this.heardAt = Date.now()
      this.check(turn)
    }
    const { problem } = await this.ask('finish', { item, sums }, turn)
    if (problem) throw new Problem(problem)
    this.change({ sent: this.state.sent + 1 })
  }

  private async pull(item: number, turn: number): Promise<void> {
    const sums: string[] = []
    for (const file of this.inbox.items[item]!.files.keys()) {
      const { path, bytes: total, title } = this.inbox.file(item, file)!
      await this.lasting(turn, async (place) => {
        const from = await this.inbox.bytesOf(item, file)
        if (from >= total) return
        const moved = this.hear(turn, title, total, true)
        await this.line.get(place, `${item}/${file}`, { file: path, from, total, moved })
      })
      this.change(CHECKING)
      const { sha256 } = await this.ask('sum', { item, file }, turn)
      sums.push(sha256)
    }
    const problem = await this.withSigns(this.inbox.finish(item, sums))
    this.check(turn)
    if (problem) throw new Problem(problem)
    this.change({ received: this.state.received + 1 })
    await this.ask('saved', { item }, turn)
  }

  /** The PC would think that this phone is gone while it works on a large file. */
  private async withSigns<T>(work: Promise<T>): Promise<T> {
    const sign = () => {
      if (this.place) void this.askAt(this.place, 'wanted', {}).catch(() => undefined)
    }
    const timer = setInterval(sign, SIGN_MS)
    return work.finally(() => clearInterval(timer))
  }

  private hear(turn: number, title: string, total: number, isComing: boolean) {
    return (bytes: number) => {
      if (turn !== this.turn) return
      this.heardAt = Date.now()
      this.moved({ title, bytes, total, isComing })
    }
  }

  private ask<N extends CallName>(
    name: N,
    input: CallInput<N>,
    turn: number,
  ): Promise<CallOutput<N>> {
    return this.lasting(turn, (place) => this.askAt(place, name, input))
  }

  private async askAt<N extends CallName>(
    place: Place,
    name: N,
    input: CallInput<N>,
  ): Promise<CallOutput<N>> {
    const text = await this.line.call(place, name, JSON.stringify(input))
    return calls[name].output.parse(JSON.parse(text)) as CallOutput<N>
  }

  /** Tries again after a lost connection, and goes on where it ended. */
  private async lasting<T>(turn: number, work: (place: Place) => Promise<T>): Promise<T> {
    for (;;) {
      this.check(turn)
      try {
        const done = await work(this.place!)
        this.check(turn)
        this.heardAt = Date.now()
        return done
      } catch (error) {
        this.check(turn)
        const isLost =
          error instanceof LineError && (error.status === null || error.status === NOT_YET)
        if (!isLost || Date.now() - this.heardAt > PATIENCE_MS) throw error
        if (this.isMoving) this.change({ problem: SEND_LOST })
        await this.rest(ASK_AGAIN_MS, turn)
      }
    }
  }
}
