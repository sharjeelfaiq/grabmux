import { requireNativeModule, type NativeModule } from 'expo'

type Events = {
  /** How much of a file is there, while it moves. */
  onMoved: (event: { path: string; bytes: number }) => void
}

/** The way to a PC: where it is, and the fingerprint of the certificate that it has to have. */
type Pc = [host: string, port: number, pin: string]
type Piece = [path: string, file: string, from: number, total: number]

/**
 * What the PC refuses fails with the code LINE_ and the number of HTTP, and LINE_0 means that it did not
 * answer. NOT_WRITTEN means that the file could not be written on this phone.
 */
declare class GrabmuxSending extends NativeModule<Events> {
  /** The model of the phone. */
  name(): string
  /** The fingerprint of its certificate, whose key never leaves the phone's key store. */
  me(): Promise<string>
  call(...to: [...Pc, name: string, text: string]): Promise<string>
  /** Adds the rest of a file of the PC to the one that is here. */
  get(...to: [...Pc, ...Piece]): Promise<void>
  put(...to: [...Pc, ...Piece]): Promise<void>
  /** The SHA-256 of a saved file, or of one in the app's own folders. */
  sum(file: string): Promise<string>
  /** Ends everything that is running. */
  stop(): Promise<void>
  keepScreenOn(isOn: boolean): Promise<void>
}

export default requireNativeModule<GrabmuxSending>('GrabmuxSending')
