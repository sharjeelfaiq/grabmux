import type { DeviceKind } from '@shared/api'
import type { Target } from '@shared/facts/send/send-address'
import { Problem, PROBLEMS } from './problems'
import type { CallInput, CallName, CallOutput } from './wire'

/** Why a call is not answered. The number is that of HTTP. */
export class Refused extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 413) {
    super(`Refused with ${status}`)
  }
}

/** The device that answers has no room for the file. */
export const FULL = 507

/** What waits for other devices while the user has it open. */
export interface Door extends Target {
  /** For the user, like that the connection is a slow one. */
  note?: string
  close: () => Promise<void>
}

/** Opens one door after the other, because two would be in each other's way. */
export class Doors {
  /** Over when no door is left that nobody has waited for. */
  private before: Promise<unknown> = Promise.resolve()

  constructor(private readonly make: (signal: AbortSignal) => Promise<Door>) {}

  /**
   * Answers at once if nobody wants it any more. A door that is ready only after that is closed again. If there is
   * none, it answers with the reason.
   */
  open(signal: AbortSignal): Promise<Door | Problem | undefined> {
    const over = new Promise<undefined>((done) => {
      if (signal.aborted) done(undefined)
      else signal.addEventListener('abort', () => done(undefined), { once: true })
    })
    const door = this.before
      .then(() => (signal.aborted ? undefined : this.make(signal)))
      .catch((error: unknown) => (error instanceof Problem ? error : new Problem(PROBLEMS.notOpen)))
    this.before = door
      .then((late) => (signal.aborted && late && 'close' in late ? late.close() : undefined))
      .catch(() => undefined)
    return Promise.race([door, over])
  }
}

/** The device that is being answered. */
export interface Guest {
  id: string
  name: string
  kind: DeviceKind
  isPaired: boolean
  seenAt: number
  /** So many of its calls are being answered. */
  waits: number
  promise?: string
  number?: string
  /** What the two users said about the digits. */
  here?: boolean
  there?: boolean
  /** What the phone offers. It cannot be changed without beginning again. */
  offer?: string
  /** Whether the user here wants it. */
  isWanted?: boolean
  /** Items that each of them has saved. The phone can say it twice after a lost answer. */
  finished: Set<number>
  taken: Set<number>
  /** Checksums of files that the phone got. */
  sums: Map<string, Promise<string>>
  /** Items that are being checked and saved. */
  finishing: Map<number, Promise<{ problem: string | null }>>
}

/** What each call of the guest is answered with. */
export type Answers<Names extends CallName = CallName> = {
  [N in Names]: (guest: Guest, input: CallInput<N>) => Promise<CallOutput<N>>
}

export const newGuest = (id: string): Guest => ({
  ...{ id, name: '', kind: 'phone', isPaired: false, seenAt: Date.now(), waits: 0 },
  ...{ finished: new Set(), taken: new Set(), finishing: new Map(), sums: new Map() },
})

/** A device that says nothing for so long has gone. Another one may take its place. */
export const QUIET_MS = 15_000
/** A paired phone has more time to get back. */
export const GONE_MS = 90_000
/** For how long nothing was heard of it. */
export const quietOf = ({ seenAt, waits }: Guest): number => (waits > 0 ? 0 : Date.now() - seenAt)
