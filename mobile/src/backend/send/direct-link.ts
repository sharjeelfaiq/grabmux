import { Platform } from 'react-native'
import { GONE_MS } from '@shared/backend/send/door'
import type { Line } from '@shared/backend/send/line'
import { LINK_NOTES, NO_LINK, Problem } from '@shared/backend/send/problems'
import type { Network } from '@shared/facts/send/send-address'
import { WAYS } from '@shared/facts/send/ways'
import native, { type DirectLink } from '../../../modules/grabmux-engine/sending'

// The network of its own that a phone makes for another one, with Wi-Fi Direct. DirectLink.kt has the part of Android.

/** Each network has its own number, so that leaving an old one never ends a newer one. */
let numbers = 0

/** Before Android 13, nobody may ask for nearby devices alone. */
const refusal = () => (Number(Platform.Version) >= 33 ? NO_LINK.refused : NO_LINK.refusedBefore)

function reasonFor(error: unknown): string {
  const code = String((error as { code?: unknown } | null)?.code)
  const [, reason] = /DIRECT_([A-Z]+)$/.exec(code) ?? []
  if (reason === 'REFUSED') return refusal()
  const known = { OFF: 'off', MISSING: 'missing', BUSY: 'busy', FAR: 'far', AWAY: 'away' } as const
  return NO_LINK[known[reason as keyof typeof known] ?? 'failed']
}

/** The number of Android is the one of the channel in MHz, or 0 without a Wi-Fi. */
const isSlow = (frequency: number) => frequency > 0 && frequency < 3000

function noteFor({ frequency, otherFrequency }: DirectLink): string | null {
  if (isSlow(frequency)) return LINK_NOTES.slow
  return isSlow(otherFrequency) ? LINK_NOTES.shared : null
}

interface Linked {
  number: number
  host: string
  note: string | null
}

/** Does it, and says with a Problem why it did not work. When the signal comes, the network ends, or the try for one. */
async function linked(
  signal: AbortSignal,
  make: (number: number) => Promise<DirectLink>,
): Promise<Linked> {
  if (signal.aborted) throw new Problem(NO_LINK.failed)
  const number = ++numbers
  // Also after a try that did not work, because Android keeps its part of it open until then.
  const leave = () => void native.closeDirect(number).catch(() => undefined)
  signal.addEventListener('abort', leave, { once: true })
  try {
    const link = await make(number)
    return { number, host: link.host, note: noteFor(link) }
  } catch (error) {
    throw new Problem(reasonFor(error))
  }
}

export const joinLink: NonNullable<Line['join']> = ({ name, password }, signal) =>
  linked(signal, (number) => native.joinDirect(number, name, password))

/** Hears what becomes of the network of this phone if Android ends it. */
interface Keeper {
  /** It is gone, and Grabmux makes the same one again. */
  lost: () => void
  back: (from: string, to: string) => Promise<void>
  /** It does not come back. */
  over: () => void
}

/** The other phone knows the name and the password, so it can go on in the same network. It waits just as long for it. */
function keepLink(
  signal: AbortSignal,
  first: Linked,
  make: (number: number, patienceMs: number) => Promise<DirectLink>,
  keeper: Keeper,
): void {
  if (signal.aborted) return
  let now = first
  const again = async () => {
    keeper.lost()
    const link = await linked(signal, (number) => make(number, GONE_MS))
    const { host } = now
    // It can end again before the door is there.
    now = link
    await keeper.back(host, link.host)
  }
  const listener = native.addListener('onDirectLost', ({ number }) => {
    if (number === now.number) void again().catch(() => signal.aborted || keeper.over())
  })
  signal.addEventListener('abort', () => listener.remove(), { once: true })
}

/** The network of this phone, or the reason why it has none. Both are for the user. */
type OwnLink =
  | { network: Network; host: string; note: string | null }
  | { network?: undefined; note: string | null }

/** Makes a network for one other phone: a fast one, or else a slow one. */
export async function openLink(signal: AbortSignal, keeper: Keeper): Promise<OwnLink> {
  let note: string | null = null
  for (const isFast of [true, false]) {
    if (!(isFast ? WAYS.fast : WAYS.slow)) continue
    // Nobody can use again what was read from an older code.
    const network = native.newNetwork()
    try {
      const make = (number: number, patienceMs = 0) =>
        native.openDirect(number, network.name, network.password, isFast, patienceMs)
      const link = await linked(signal, make)
      keepLink(signal, link, make, keeper)
      return { network, ...link }
    } catch (error) {
      note = (error as Problem).message
      // Everything else is in the way of the slow one too.
      if (note !== NO_LINK.failed) break
    }
  }
  return { note }
}
