import type { Target } from '@shared/send-address'

/** Why a call is not answered. The number is that of HTTP. */
export class Refused extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 413) {
    super(`Refused with ${status}`)
  }
}

/** What waits for phones while the user has it open. */
export interface Door extends Target {
  close: () => Promise<void>
}

/** The phone that is being answered. */
export interface Guest {
  id: string
  name: string
  isPaired: boolean
  seenAt: number
  promise?: string
  number?: string
  /** What the two users said about the digits. */
  here?: boolean
  there?: boolean
  /** Whether the user here wants what the phone offers. */
  isWanted?: boolean
  /** Items that each of them has saved. The phone can say it twice after a lost answer. */
  finished: Set<number>
  taken: Set<number>
  /** Items that are being checked and saved. */
  finishing: Map<number, Promise<{ problem: string | null }>>
}

export const newGuest = (id: string): Guest => ({
  ...{ id, name: '', isPaired: false, seenAt: Date.now() },
  ...{ finished: new Set(), taken: new Set(), finishing: new Map() },
})
