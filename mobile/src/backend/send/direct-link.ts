import { Platform } from 'react-native'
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
  const known = { OFF: 'off', MISSING: 'missing', BUSY: 'busy', FAR: 'far' } as const
  return NO_LINK[known[reason as keyof typeof known] ?? 'failed']
}

/** The number of Android is the one of the channel in MHz, or 0 without a Wi-Fi. */
const isSlow = (frequency: number) => frequency > 0 && frequency < 3000

function noteFor({ frequency, otherFrequency }: DirectLink): string | null {
  if (isSlow(frequency)) return LINK_NOTES.slow
  return isSlow(otherFrequency) ? LINK_NOTES.shared : null
}

/** Does it, and says with a Problem why it did not work. When the signal comes, the network ends, or the try for one. */
async function linked(
  signal: AbortSignal,
  make: (number: number) => Promise<DirectLink>,
): Promise<{ host: string; note: string | null }> {
  if (signal.aborted) throw new Problem(NO_LINK.failed)
  const number = ++numbers
  // Also after a try that did not work, because Android keeps its part of it open until then.
  const leave = () => void native.closeDirect(number).catch(() => undefined)
  signal.addEventListener('abort', leave, { once: true })
  try {
    const link = await make(number)
    return { host: link.host, note: noteFor(link) }
  } catch (error) {
    throw new Problem(reasonFor(error))
  }
}

export const joinLink: NonNullable<Line['join']> = ({ name, password }, signal) =>
  linked(signal, (number) => native.joinDirect(number, name, password))

/** The network of this phone, or the reason why it has none. Both are for the user. */
type OwnLink =
  | { network: Network; host: string; note: string | null }
  | { network?: undefined; note: string | null }

/** Makes a network for one other phone: a fast one, or else a slow one. */
export async function openLink(signal: AbortSignal): Promise<OwnLink> {
  let note: string | null = null
  for (const isFast of [true, false]) {
    if (!(isFast ? WAYS.fast : WAYS.slow)) continue
    // Nobody can use again what was read from an older code.
    const network = native.newNetwork()
    try {
      const make = (number: number) =>
        native.openDirect(number, network.name, network.password, isFast)
      return { network, ...(await linked(signal, make)) }
    } catch (error) {
      note = (error as Problem).message
      // Everything else is in the way of the slow one too.
      if (note !== NO_LINK.failed) break
    }
  }
  return { note }
}
