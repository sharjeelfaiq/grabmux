import type { Target } from '@shared/facts/send/send-address'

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

export const newGuest = (id: string): Guest => ({
  ...{ id, name: '', isPaired: false, seenAt: Date.now(), waits: 0 },
  ...{ finished: new Set(), taken: new Set(), finishing: new Map(), sums: new Map() },
})

/** A device that says nothing for so long has gone. Another one may take its place. */
export const QUIET_MS = 15_000
/** A paired phone has more time to get back. */
export const GONE_MS = 90_000
/** For how long nothing was heard of it. */
export const quietOf = ({ seenAt, waits }: Guest): number => (waits > 0 ? 0 : Date.now() - seenAt)
