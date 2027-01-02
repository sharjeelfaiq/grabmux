import { requireNativeModule, type NativeModule } from 'expo'

/** What another device asks of this phone. It waits until it is answered. */
export interface AskedEvent {
  id: number
  /** The same for all that come over one connection. */
  connection: number
  /** The fingerprint of the certificate that the other device has proved to own. */
  device: string
  method: string
  url: string
  length: number
}

type Events = {
  /** How much of a file is there, while it moves. One that this phone was asked for has the path "asked/" and the number. */
  onMoved: (event: { path: string; bytes: number }) => void
  onAsked: (event: AskedEvent) => void
  /** The door has closed while the user was away, and now the app is in front again. */
  onShut: () => void
  /** The door is only kept open while the user is away. It comes every few seconds, because timers stand still then. */
  onAway: () => void
  /** Android has ended the network of this phone, for example because Wi-Fi was switched off. */
  onDirectLost: (event: { number: number }) => void
  /** The user has pressed Stop in the notification. */
  onStopSending: () => void
  /** Android has accepted the service and then not let it begin. */
  onServiceRefused: () => void
}

/** The way to the device that listens: where it is, and the fingerprint of the certificate that it has to have. */
type Pc = [host: string, port: number, pin: string]
type Piece = [path: string, file: string, from: number, total: number]
type AskedPiece = [id: number, file: string, from: number, total: number]
interface Limits {
  connections: number
  ofOne: number
  quietMs: number
  handshakeMs: number
  headers: number
}

/** A network of the phone's own, or the one of another phone that it has joined. */
export interface DirectLink {
  /** The address in it of the phone that has made it. */
  host: string
  /** The channel in MHz, and the one of the Wi-Fi that this phone is in as well. That is 0 without one. */
  frequency: number
  otherFrequency: number
}

/**
 * What the other device refuses fails with the code LINE_ and the number of HTTP, and LINE_0 means that it did not
 * answer or is gone. NOT_WRITTEN means that the file could not be written on this phone.
 */
declare class GrabmuxSending extends NativeModule<Events> {
  /** The model of the phone. */
  name(): string
  /** The fingerprint of its certificate, whose key never leaves the phone's key store. */
  me(): Promise<string>
  call(...to: [...Pc, name: string, text: string]): Promise<string>
  /** Adds the rest of a file of the other device to the one that is here. */
  get(...to: [...Pc, ...Piece]): Promise<void>
  put(...to: [...Pc, ...Piece]): Promise<void>
  /** The SHA-256 of a saved file, or of one in the app's own folders. */
  sum(file: string): Promise<string>
  /** Ends everything that this phone has asked for. */
  stop(): Promise<void>

  /** The addresses of this phone in its Wi-Fi, and never those of mobile data. */
  wifiHosts(): Promise<string[]>
  /** Listens at these addresses, and answers with the port. It is another one if the wanted one is taken. */
  listen(hosts: string[], port: number, limits: Limits): Promise<number>
  /** Listens at another address in place of this one, with the same port. Everybody who is connected stays. */
  moveDoor(from: string, to: string): Promise<void>
  /** What the other device has sent, as text. It fails with LINE_413 if that is longer. */
  readAsked(id: number, most: number, patienceMs: number): Promise<string>
  /** Answers with the rest of a file. It fails with LINE_404 if that has another size. */
  giveFile(...to: AskedPiece): Promise<void>
  /** Adds what the other device sends to a file. */
  takeFile(...to: AskedPiece): Promise<void>
  reply(id: number, status: number, text: string): Promise<void>
  /** Ends the connection of this request. */
  cutAsked(id: number): Promise<void>
  /** Whether it goes on listening behind other apps and with a dark screen. A new door does not. */
  keepOpen(isWanted: boolean): Promise<void>
  stopListening(): Promise<void>

  /** A name and a password that nobody can guess, for one network. */
  newNetwork(): { name: string; password: string }
  /**
   * Makes a network with this name, at 5 GHz or at 2.4 GHz. The numbers go up. One that does not work fails with
   * DIRECT_ and OFF, REFUSED, MISSING, BUSY, FAILED or STOPPED, or with AWAY because the user is in another app. It
   * tries again as long as the patience lasts.
   */
  openDirect(
    ...network: [
      number: number,
      name: string,
      password: string,
      isFast: boolean,
      patienceMs: number,
    ]
  ): Promise<DirectLink>
  /** Joins the network of another phone, or finds that this one is still in it. This can also fail with DIRECT_FAR. */
  joinDirect(number: number, name: string, password: string): Promise<DirectLink>
  /** Ends the network with this number and every older one, also while it is still being made. */
  closeDirect(number: number): Promise<void>

  /** Keeps sending going behind other apps. It fails if Android does not let the app begin this now. */
  startService(): Promise<void>
  endService(): Promise<void>
  keepScreenOn(isOn: boolean): Promise<void>
}

export default requireNativeModule<GrabmuxSending>('GrabmuxSending')
