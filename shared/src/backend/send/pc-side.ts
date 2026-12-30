import { addressFor } from '@shared/facts/send/send-address'
import { GONE_MS, newGuest, QUIET_MS, quietOf, Refused, type Door, type Guest } from './door'
import { ON_PC } from './problems'
import { itemsOf, Sending, type SendOptions } from './sending'
import {
  calls,
  digitsOf,
  FOR_STRANGERS,
  MOST_TEXT,
  MOST_TEXT_OF_STRANGERS,
  newNumber,
  promiseOf,
  VERSION,
  type CallInput,
  type CallName,
  type CallOutput,
  type Offered,
} from './wire'

type Calls = { [N in CallName]: (guest: Guest, input: CallInput<N>) => Promise<CallOutput<N>> }

/** Nobody came, or everything is done. Then nothing listens any more. */
const IDLE_MS = 10 * 60_000
/** So nobody can try many digits. After that, the user has to open it again. */
const MOST_TRIES = 3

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
    if (!door) return this.fail(ON_PC.notOpen)
    if (door.hosts.length === 0) {
      await door.close()
      return this.fail(ON_PC.noNetwork)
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
    // Checking a large file takes a while.
    guest.waits++
    try {
      return await answer(guest, checked.data)
    } finally {
      guest.waits--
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
    this.fail(ON_PC.noRoom)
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

  private get isOver(): boolean {
    return ['done', 'failed'].includes(this.state.step)
  }

  /** A paired phone goes before a stranger that says nothing more. */
  private welcome(device: string): void {
    if (!this.door) throw new Refused(403)
    // Whoever wants more has to wait until the user opens it again.
    if (this.isOver) throw new Refused(403)
    const { guest } = this
    if (guest?.id === device) return
    const isBusy = guest && quietOf(guest) < (guest.isPaired ? GONE_MS : QUIET_MS)
    const isKnown = this.options.devices.has(device)
    if (isBusy && (guest.isPaired || guest.promise || !isKnown)) throw new Refused(409)
    if (!isKnown && this.tries >= MOST_TRIES) throw new Refused(403)
    this.guest = newGuest(device)
  }

  private readonly answers: Calls = {
    hello: async (guest, { name, isKnown }) => {
      // Whoever says it again begins again.
      Object.assign(guest, { name, isPaired: isKnown && this.options.devices.has(guest.id) })
      for (const key of ['isWanted', 'promise', 'offer'] as const) delete guest[key]
      for (const known of [guest.finished, guest.taken, guest.sums]) known.clear()
      // Nobody may answer for what is offered next.
      if (this.state.step === 'ask') this.change({ step: 'wait', coming: [] })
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
        this.guest = undefined
        this.fail(ON_PC.tooMany)
        throw new Refused(403)
      }
      delete guest.here
      delete guest.there
      const number = await newNumber()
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
      const offer = JSON.stringify(items)
      // Said twice after a lost answer. Something else would take the place of what the user reads.
      if (guest.offer === offer) return { items: going }
      if (guest.offer !== undefined) throw new Refused(403)
      guest.offer = offer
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
    sum: async ({ sums }, { item, file }) => {
      const found = this.outbox.file(item, file)
      if (!found) throw new Refused(404)
      // The phone asks again if it hears nothing for long, and must not begin it anew.
      const sum = sums.get(found.file) ?? this.options.sumOf(found.file)
      sums.set(found.file, sum)
      return { sha256: await sum }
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
    } else this.fail(going.length > 0 ? ON_PC.notWanted : ON_PC.stopped)
  }

  private async decide(guest: Guest, items: Offered[]): Promise<void> {
    const { offer } = guest
    const isOld = () => guest !== this.guest || guest.offer !== offer
    const problem = await this.inbox.open(items)
    if (isOld()) return
    if (problem) {
      guest.isWanted = false
      return this.fail(problem)
    }
    const yes = await this.question({ step: 'ask', coming: itemsOf(items) })
    if (isOld()) return
    // Only for exactly what the user has seen.
    guest.isWanted = yes && this.inbox.items === items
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
    const quiet = guest ? quietOf(guest) : Date.now() - this.openedAt
    // The phone has heard how it ended. The user still reads it, but nobody can call any more.
    if (this.isOver && (!guest || quiet > QUIET_MS)) return void this.stop()
    if (quiet > IDLE_MS) return void this.close()
    if (!guest || quiet < GONE_MS) return
    this.guest = undefined
    this.openedAt = Date.now()
    if (['compare', 'ask', 'wait', 'moving'].includes(this.state.step)) this.fail(ON_PC.gone)
  }
}
