import { randomUUID } from 'node:crypto'
import { sha256 } from '@platform/system'
import { addressFor } from '@shared/send-address'
import { newGuest, Refused, type Door, type Guest } from './door'
import { itemsOf, Sending, type SendOptions } from './sending'
import {
  calls,
  digitsOf,
  FOR_STRANGERS,
  MOST_TEXT,
  MOST_TEXT_OF_STRANGERS,
  promiseOf,
  VERSION,
  type CallInput,
  type CallName,
  type CallOutput,
  type Offered,
} from './wire'

type Calls = { [N in CallName]: (guest: Guest, input: CallInput<N>) => Promise<CallOutput<N>> }

/** A device that says nothing for so long has gone. Another one may take its place. */
const QUIET_MS = 15_000
/** The phone tries for some minutes to get back. */
const GONE_MS = 90_000
/** Nobody came, or everything is done. Then nothing listens any more. */
const IDLE_MS = 10 * 60_000
/** So nobody can try many digits. After that, the user has to open it again. */
const MOST_TRIES = 3

const TOO_MANY =
  'Another device tried to connect three times. If that was not you, close this and try again later.'
const NO_NETWORK = 'This PC is in no home network. Connect it to the same network as the phone.'
const NO_ROOM = 'The drive of the save folder is full. Make room and send the rest again.'
const GONE = 'The phone is gone. Open Grabmux on both devices and try again.'
const NOT_WANTED = 'The phone did not take it.'
const STOPPED = 'The phone has stopped.'
const NOT_OPEN = 'Grabmux could not open the way for the phone. Start Grabmux again.'

/**
 * The side of the PC. It answers one phone, and only while the user has it open. A phone that is not
 * paired can do nothing but ask to be paired.
 */
export class PcSide extends Sending {
  private door: Door | undefined
  private guest: Guest | undefined
  private tries = 0
  private openedAt = 0
  private watch: ReturnType<typeof setInterval> | undefined

  constructor(
    options: SendOptions,
    private readonly openDoor: (side: PcSide) => Promise<Door>,
  ) {
    super(options)
  }

  protected async begin(): Promise<void> {
    this.tries = 0
    this.guest = undefined
    const door = await this.openDoor(this).catch(() => undefined)
    if (!door) return this.fail(NOT_OPEN)
    if (door.hosts.length === 0) {
      await door.close()
      return this.fail(NO_NETWORK)
    }
    this.door = door
    this.openedAt = Date.now()
    this.watch = setInterval(() => this.lookForGuest(), 5000)
    this.change({ step: 'code', address: addressFor(door) })
  }

  protected async stop(): Promise<void> {
    clearInterval(this.watch)
    this.guest = undefined
    const { door } = this
    this.door = undefined
    await door?.close()
  }

  /** The device is the fingerprint of the certificate that it has proved to own. */
  async call(device: string, name: string, input: unknown): Promise<unknown> {
    if (!Object.hasOwn(calls, name)) throw new Refused(404)
    const known = name as CallName
    if (known === 'hello') this.welcome(device)
    const guest = this.guestFor(device, known)
    const checked = calls[known].input.safeParse(input)
    if (!checked.success) throw new Refused(400)
    // Each answer belongs to the name of its call.
    const answer = this.answers[known] as (guest: Guest, input: unknown) => Promise<unknown>
    try {
      return await answer(guest, checked.data)
    } finally {
      // Checking a large file takes a while.
      guest.seenAt = Date.now()
    }
  }

  isPaired(device: string): boolean {
    return this.guest?.id === device && this.guest.isPaired
  }

  /** How many letters a message of this device may have. */
  mostOf(device: string): number {
    return this.isPaired(device) ? MOST_TEXT : MOST_TEXT_OF_STRANGERS
  }

  /** A file could not be written. */
  noRoom(): void {
    this.fail(NO_ROOM)
  }

  /** A file that the phone gets. */
  outgoing(device: string, item: number, file: number) {
    this.guestFor(device, 'sum')
    const found = this.outbox.file(item, file)
    if (!found) throw new Refused(404)
    const { title, bytes: total } = found
    return { ...found, moved: (bytes: number) => this.hear(title, bytes, total, false) }
  }

  /** Where a file of the phone goes. It has to go on where the last piece ended. */
  async incoming(device: string, item: number, file: number, from: number) {
    const guest = this.guestFor(device, 'have')
    const found = guest.isWanted ? this.inbox.file(item, file) : undefined
    if (!found) throw new Refused(guest.isWanted ? 404 : 403)
    if ((await this.inbox.bytesOf(item, file)) !== from) throw new Refused(409)
    const { title, bytes: total } = found
    return { ...found, moved: (bytes: number) => this.hear(title, bytes, total, true) }
  }

  private hear(title: string, bytes: number, total: number, isComing: boolean): void {
    if (this.guest) this.guest.seenAt = Date.now()
    if (['wait', 'moving'].includes(this.state.step)) this.moved({ title, bytes, total, isComing })
  }

  private guestFor(device: string, call: CallName): Guest {
    if (!this.door) throw new Refused(403)
    const { guest } = this
    if (guest?.id !== device) throw new Refused(call === 'hello' ? 409 : 403)
    if (!guest.isPaired && !FOR_STRANGERS.includes(call)) throw new Refused(403)
    guest.seenAt = Date.now()
    return guest
  }

  /** A paired phone goes before a stranger that says nothing more. */
  private welcome(device: string): void {
    if (!this.door) throw new Refused(403)
    const { guest } = this
    if (guest?.id === device) return
    const isBusy = guest && Date.now() - guest.seenAt < QUIET_MS
    const isKnown = this.options.devices.has(device)
    if (isBusy && (guest.isPaired || guest.promise || !isKnown)) throw new Refused(409)
    if (!isKnown && this.tries >= MOST_TRIES) throw new Refused(403)
    this.guest = newGuest(device)
  }

  private readonly answers: Calls = {
    hello: async (guest, { name, isKnown }) => {
      // Whoever says it again begins again.
      Object.assign(guest, { name, isPaired: isKnown && this.options.devices.has(guest.id) })
      delete guest.isWanted
      delete guest.promise
      guest.finished.clear()
      guest.taken.clear()
      if (guest.isPaired) {
        this.options.devices.use(guest)
        this.change({ device: name })
      }
      return { version: VERSION, name: this.options.name, isPaired: guest.isPaired }
    },
    'pair-begin': async (guest, { promise }) => {
      if (guest.isPaired) throw new Refused(409)
      this.tries++
      if (this.tries > MOST_TRIES) {
        this.fail(TOO_MANY)
        throw new Refused(403)
      }
      delete guest.here
      delete guest.there
      const number = await sha256(`${randomUUID()}${randomUUID()}${randomUUID()}`)
      Object.assign(guest, { promise, number })
      return { number }
    },
    'pair-open': async (guest, { number }) => {
      const { promise, number: pcNumber } = guest
      // A number works once.
      delete guest.number
      if (!pcNumber || !this.door || (await promiseOf(number)) !== promise) throw new Refused(403)
      const pair = { phone: guest.id, pc: this.door.pin, phoneNumber: number, pcNumber }
      const digits = await digitsOf(pair)
      void this.question({ step: 'compare', digits, device: guest.name }).then((yes) => {
        guest.here = yes
        this.settle(guest)
      })
      return {}
    },
    'pair-answer': async (guest, { yes }) => {
      if (yes !== null) guest.there = yes
      this.settle(guest)
      const { here, isPaired } = guest
      return { state: isPaired ? 'yes' : here === false || yes === false ? 'no' : 'waiting' }
    },
    offer: async (guest, { items }) => {
      const going = this.outbox.items.map(({ offered }) => offered)
      delete guest.isWanted
      const coming = itemsOf(items)
      if (coming.length === 0) this.change({ step: going.length > 0 ? 'wait' : 'done', coming })
      else void this.decide(guest, items)
      return { items: going }
    },
    wanted: async ({ isWanted }) => ({
      state: isWanted === undefined ? 'waiting' : isWanted ? 'yes' : 'no',
    }),
    have: async (guest, { item, file }) => {
      if (!guest.isWanted) throw new Refused(403)
      return { bytes: await this.inbox.bytesOf(item, file) }
    },
    sum: async (_guest, { item, file }) => {
      const found = this.outbox.file(item, file)
      if (!found) throw new Refused(404)
      return { sha256: await this.options.sumOf(found.file) }
    },
    finish: async (guest, { item, sums }) => {
      // The phone asks again if its patience ends while a large file is checked.
      const answer = guest.finishing.get(item) ?? this.finish(guest, item, sums)
      guest.finishing.set(item, answer)
      return answer.finally(() => guest.finishing.delete(item))
    },
    saved: async (guest, { item }) => {
      if (this.outbox.items[item]) guest.taken.add(item)
      this.change({ sent: guest.taken.size, moving: null })
      return {}
    },
    end: async (guest) => {
      this.leave(guest)
      return {}
    },
  }

  private async finish(guest: Guest, item: number, sums: string[]) {
    if (!guest.isWanted) throw new Refused(403)
    if (guest.finished.has(item)) return { problem: null }
    const problem = await this.inbox.finish(item, sums)
    if (!problem) {
      guest.finished.add(item)
      this.change({ received: guest.finished.size, moving: null })
    }
    return { problem }
  }

  /** The phone has finished, or its user has stopped it. */
  private leave(guest: Guest): void {
    this.guest = undefined
    const { step, sent, received, going, coming } = this.state
    if (!['compare', 'ask', 'wait', 'moving', 'code'].includes(step)) return
    if (!guest.isPaired) this.change({ step: 'code', digits: null, device: null })
    else if (sent + received > 0 || going.length + coming.length === 0) {
      this.change({ step: 'done', moving: null })
    } else this.fail(going.length > 0 ? NOT_WANTED : STOPPED)
  }

  private async decide(guest: Guest, items: Offered[]): Promise<void> {
    const problem = await this.inbox.open(items)
    if (problem) {
      guest.isWanted = false
      return this.fail(problem)
    }
    const yes = await this.question({ step: 'ask', coming: itemsOf(items) })
    guest.isWanted = yes
    const goesOn = yes || this.outbox.items.length > 0
    this.change({ step: goesOn ? 'wait' : 'done', ...(!yes && { coming: [] }) })
  }

  /** Paired only when both users have said that the digits are the same. */
  private settle(guest: Guest): void {
    if (guest !== this.guest || guest.isPaired) return
    const { id, name, here, there } = guest
    if (here === false || there === false) {
      this.answer(false)
      delete guest.promise
      return this.change({ step: 'code', digits: null, device: null })
    }
    if (here && there) {
      guest.isPaired = true
      this.options.devices.use({ id, name })
    }
    if (here) this.change({ step: 'wait', digits: null })
  }

  private lookForGuest(): void {
    const { guest } = this
    const quiet = Date.now() - (guest?.seenAt ?? this.openedAt)
    if (quiet > IDLE_MS) return void this.close()
    if (!guest || quiet < GONE_MS) return
    this.guest = undefined
    this.openedAt = Date.now()
    if (['compare', 'ask', 'wait', 'moving'].includes(this.state.step)) this.fail(GONE)
  }
}
