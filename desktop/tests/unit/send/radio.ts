import type { Door } from '@shared/backend/send/door'
import { LineError, type Line } from '@shared/backend/send/line'
import { Problem } from '@shared/backend/send/problems'
import type { Network } from '@shared/facts/send/send-address'
import { nodeLine } from './node-line'
import { phone } from './phones'
import { device } from './two-devices'

// A phone makes a network of its own, and another one joins it. The radio is played here, so this shows what the two
// phones say and when, and nothing about the network itself.

export const DIRECT = '192.168.49.1'
export const HOME = '192.168.0.7'
export const NETWORK = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }

/** A phone that shows a code with its own network. It is found only at the hosts that are in reach of the other one. */
export const maker = (hosts: string[] = []) =>
  phone('First', async (open: Promise<Door>) =>
    Object.assign(await open, { hosts, network: NETWORK }),
  )

type Joined = Awaited<ReturnType<NonNullable<Line['join']>>>
type Move = Line['get']
/** A phone with a radio that answers like this. Without the network of the other phone, it reaches only what is near. */
export function reader(joins: () => Promise<Joined>, near: string[] = [HOME]) {
  const heard = { wasStillIn: false, called: [] as string[], joined: [] as Network[] }
  const radio = {
    ...{ ...heard, isIn: false, isMute: false },
    /** Where the first phone is in its network. */
    host: DIRECT,
    /** The connection breaks once so much of a file has moved, and this phone is in no network any more. */
    cutAt: Infinity,
    /** How much of all files has moved, also twice. */
    bytes: 0,
  }
  const real = nodeLine(device('Second').identity)
  const at = ({ host }: { host: string }) => {
    radio.called.push(host)
    if (host === HOME) radio.wasStillIn ||= radio.isIn
    if (!(host === radio.host ? radio.isIn : near.includes(host))) throw new LineError(null)
  }
  const move =
    (way: Move): Move =>
    async (to, path, piece) => {
      at(to)
      let before = piece.from
      const moved = (bytes: number) => {
        radio.bytes += bytes - before
        before = bytes
        piece.moved(bytes)
        if (bytes < radio.cutAt) return
        Object.assign(radio, { cutAt: Infinity, isIn: false })
        real.stop()
      }
      return way(to, path, { ...piece, moved })
    }
  const line: Partial<Line> = {
    ...real,
    call: async (to, name, text) => {
      at(to)
      return radio.isMute ? new Promise(() => {}) : real.call(to, name, text)
    },
    get: move(real.get),
    put: move(real.put),
    join: async (network, signal) => {
      radio.joined.push(network)
      signal.addEventListener('abort', () => (radio.isIn = false))
      const joined = await joins()
      radio.isIn = !signal.aborted
      return joined
    },
  }
  return { ...phone('Second', undefined, line), radio }
}
export const goodRadio = () => reader(() => Promise.resolve({ host: DIRECT, note: 'A note.' }))
export const badRadio = (reason: string) => reader(() => Promise.reject(new Problem(reason)))

/** The code is read, and the user says that it was meant. */
export async function reads(second: ReturnType<typeof reader>, address: string | null) {
  await second.side.open({ ids: [], address: address! })
  await second.says('connect', true)
}
