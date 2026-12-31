import type { Network } from '@shared/facts/send/send-address'

// What the phone needs of its own system to reach the PC.

/** The PC has answered with this number of HTTP, or with nothing. Or this phone is full. */
export class LineError extends Error {
  constructor(readonly status: number | null | 'full') {
    super(`The other device answered with ${status}`)
  }
}

export interface Place {
  host: string
  port: number
  pin: string
}

interface Piece {
  /** The address of the file on this phone. */
  file: string
  from: number
  total: number
  /** Hears how much of the whole file is there. */
  moved: (bytes: number) => void
}

/** Where the phone that made a network is in it. */
interface Joined {
  host: string
  /** For the user, like that the connection is a slow one. */
  note: string | null
}

/** How the phone reaches the PC. Only the device with the certificate of the place gets an answer. */
export interface Line {
  /** The fingerprint of the certificate of this phone. */
  me: () => Promise<string>
  call: (to: Place, name: string, text: string) => Promise<string>
  /** Adds the rest of a file of the PC to the one that is here. */
  get: (to: Place, path: string, piece: Piece) => Promise<void>
  put: (to: Place, path: string, piece: Piece) => Promise<void>
  /** Ends everything that is running. */
  stop: () => void
  /**
   * Goes into the network of another phone, or says why not with a Problem. It stays there until the signal comes,
   * which also ends a try that is still running.
   */
  join?: (network: Network, signal: AbortSignal) => Promise<Joined>
}
