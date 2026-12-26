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
}
