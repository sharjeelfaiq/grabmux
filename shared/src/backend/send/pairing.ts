import type { SendState } from '@shared/api'
import type { DeviceStore } from '@shared/backend/database/devices'
import { Refused, type Answers, type Guest } from './door'
import { digitsOf, newNumber, promiseOf } from './wire'

/** So nobody can try many digits. After that, the user has to open it again. */
const MOST_TRIES = 3

/** What pairing needs of the side that listens. */
interface Listening {
  devices: DeviceStore
  /** The fingerprint of this device, while it listens. */
  pin: () => string | undefined
  isHere: (guest: Guest) => boolean
  /** Asks the user whether both devices show these digits. */
  compare: (digits: string, guest: Guest) => Promise<boolean>
  /** Answers that question in place of the user. */
  answer: (yes: boolean) => void
  change: (change: Partial<SendState>) => void
  /** Ends it, because somebody has tried too often. */
  tooMany: () => void
}

/** Makes a stranger a device that is known. Only the two users can do that. */
export class Pairing {
  private tries = 0

  constructor(private readonly side: Listening) {}

  /** The user has opened it again. */
  begin(): void {
    this.tries = 0
  }

  get isUsedUp(): boolean {
    return this.tries >= MOST_TRIES
  }

  readonly answers: Answers<'pair-begin' | 'pair-open' | 'pair-answer'> = {
    'pair-begin': async (guest, { promise }) => {
      if (guest.isPaired) throw new Refused(409)
      this.tries++
      if (this.tries > MOST_TRIES) {
        this.side.tooMany()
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
      if (!pcNumber || (await promiseOf(number)) !== promise) throw new Refused(403)
      const pc = this.side.pin()
      if (!pc) throw new Refused(403)
      const digits = await digitsOf({ phone: guest.id, pc, phoneNumber: number, pcNumber })
      // Working them out can take a moment, and the user may have closed it since then.
      if (!this.side.isHere(guest)) throw new Refused(403)
      void this.side.compare(digits, guest).then((yes) => {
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
  }

  /** Paired only when both users have said that the digits are the same. */
  private settle(guest: Guest): void {
    if (!this.side.isHere(guest) || guest.isPaired) return
    const { id, name, here, there } = guest
    if (here === false || there === false) {
      this.side.answer(false)
      delete guest.promise
      return this.side.change({ step: 'code', digits: null, device: null, other: null })
    }
    if (here && there) {
      guest.isPaired = true
      this.side.devices.use({ id, name })
    }
    if (here) this.side.change({ step: 'wait', digits: null })
  }
}
