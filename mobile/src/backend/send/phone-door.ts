import { Refused, type Door } from '@shared/backend/send/door'
import { answersOf, LIMITS, USUAL_PORT, type Asked } from '@shared/backend/send/door-answers'
import type { ListeningSide } from '@shared/backend/send/listening-side'
import { Problem } from '@shared/backend/send/problems'
import { WAYS } from '@shared/facts/send/ways'
import native, { type AskedEvent } from '../../../modules/grabmux-engine/sending'
import { savedFile } from '../../platform/saving'
import { openLink } from './direct-link'

// The way for another device to this phone. Door.kt has the connections and moves the files, and
// shared/src/backend/send/ says what the other device is told.

/** The addresses in a code. A phone has rarely more than one. */
const MOST_HOSTS = 4
/** Only in the build for the emulator, whose tests reach the phone over the cable. That ends at the phone itself. */
const FOR_TESTS = process.env['EXPO_PUBLIC_DEVICE_TESTS'] === '1' ? ['127.0.0.1'] : []

/** A file in the app's own folders has a path, and a saved one has an address of Android. */
export const addressOf = (file: string) => (file.startsWith('/') ? file : savedFile(file).address)

/** Says why something did not work in the words of the shared rules. */
async function explained<T>(work: Promise<T>): Promise<T> {
  try {
    return await work
  } catch (error) {
    const code = String((error as { code?: unknown } | null)?.code)
    if (code.endsWith('NOT_WRITTEN')) throw Object.assign(new Error('Full'), { code: 'ENOSPC' })
    if (code.endsWith('LINE_404')) throw new Refused(404)
    if (code.endsWith('LINE_413')) throw new Refused(413)
    throw error
  }
}

const move =
  (id: number, way: 'giveFile' | 'takeFile'): Asked['give'] =>
  async (file, from, total, moved) => {
    const listener = native.addListener('onMoved', (event) => {
      if (event.path === `asked/${id}`) moved(event.bytes)
    })
    try {
      await explained(native[way](id, addressOf(file), from, total))
    } finally {
      listener.remove()
    }
  }

function askedBy({ id, ...about }: AskedEvent): Asked {
  const cut = () => void native.cutAsked(id).catch(() => undefined)
  return {
    ...about,
    read: (most, patienceMs) => explained(native.readAsked(id, most, patienceMs)),
    give: move(id, 'giveFile'),
    take: move(id, 'takeFile'),
    // Whoever is gone needs no answer.
    reply: (status, text = '') => native.reply(id, status, text).catch(cut),
    cut,
  }
}

/**
 * Lets other devices in while the user has sending open. Everything they ask is answered by the given side. If the signal
 * comes, nobody waits for the door any more.
 */
export async function openPhoneDoor(side: ListeningSide, signal: AbortSignal): Promise<Door> {
  const answer = answersOf(side)
  const link = new AbortController()
  const giveUp = () => link.abort()
  const listeners = [
    native.addListener('onAsked', (asked) => {
      // Timers stand still behind other apps. Nobody else may keep this phone listening for a paired device that has gone.
      if (!side.isPaired(asked.device)) side.lookForGuest()
      void answer(askedBy(asked))
    }),
    native.addListener('onShut', () => void side.renew()),
  ]
  const close = async () => {
    for (const listener of listeners) listener.remove()
    // The network ends in any case, and only after nothing listens in it.
    await native.stopListening().finally(() => link.abort())
  }
  try {
    // A network of its own can take this phone some seconds.
    signal.addEventListener('abort', giveUp, { once: true })
    if (signal.aborted) giveUp()
    const own = await openLink(link.signal)
    const hosts = WAYS.sameWifi ? (await native.wifiHosts()).slice(0, MOST_HOSTS) : []
    if (link.signal.aborted) throw new Error('Nobody waits for it any more')
    if (!own.network && hosts.length === 0 && own.note) throw new Problem(own.note)
    const places = [...(own.network ? [own.host] : []), ...hosts, ...FOR_TESTS]
    // Without a network nobody can come, and the side says so.
    const port = places.length > 0 ? await native.listen(places, USUAL_PORT, LIMITS) : USUAL_PORT
    const { network, note } = own
    const pin = await native.me()
    return { hosts, port, pin, close, ...(network && { network }), ...(note && { note }) }
  } catch (error) {
    await close()
    throw error
  } finally {
    signal.removeEventListener('abort', giveUp)
  }
}
