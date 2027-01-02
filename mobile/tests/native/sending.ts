import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { appendFileSync, createReadStream, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { ListeningSide } from '@shared/backend/send/listening-side'
import { Refused } from '@shared/backend/send/door'
import { nativeLink } from './direct'
import { nativeDoor } from './door'
import { phone } from './engine'

// Sending.kt for tests on this computer. The PC is the real one, without the network between them: the
// tests of the Windows app have that. door.ts has the side that listens.

export const network = {
  pc: null as ListeningSide | null,
  host: '192.168.0.1',
  /** Where it is in the network that it has made for this phone. */
  direct: null as string | null,
}
/** What keeps the phone at work while two devices are connected. */
export const service = {
  starts: 0,
  isRunning: false,
  isScreenKept: false,
  /** Android refuses to begin it behind another app. */
  isRefused: false,
  /** The button in its notification. */
  pressStop: () => void events.emit('onStopSending'),
  refuseLater: () => void events.emit('onServiceRefused'),
}
const ME = 'c'.repeat(64)
const events = new EventEmitter()

const lost = (status: number) => Object.assign(new Error('Refused'), { code: `LINE_${status}` })

/** Works only with the PC at the right place and with its certificate. */
async function reach<T>(host: string, work: (pc: ListeningSide) => Promise<T>): Promise<T> {
  if (!network.pc || ![network.host, network.direct].includes(host)) throw lost(0)
  try {
    return await work(network.pc)
  } catch (error) {
    throw lost(error instanceof Refused ? error.status : 409)
  }
}

const placeOf = (path: string) => path.split('/').map(Number) as [number, number]
/** A saved video of either side. Behind the "#" is its name. */
const pathOf = (file: string) => phone.pathOf(file.split('#')[0]!)

export default {
  addListener(event: string, listener: (message: unknown) => void) {
    events.on(event, listener)
    return { remove: () => events.off(event, listener) }
  },
  name: () => 'Test phone',
  me: async () => ME,
  call: (host: string, _port: number, _pin: string, name: string, text: string) =>
    reach(host, async (pc) => JSON.stringify(await pc.call(ME, name, JSON.parse(text)))),
  get: (host: string, _port: number, _pin: string, path: string, file: string, from: number) =>
    reach(host, async (pc) => {
      const found = pc.outgoing(ME, ...placeOf(path))
      appendFileSync(file, (await readFile(pathOf(found.file))).subarray(from))
      events.emit('onMoved', { path, bytes: found.bytes })
      found.moved(found.bytes)
    }),
  put: (host: string, _port: number, _pin: string, path: string, file: string, from: number) =>
    reach(host, async (pc) => {
      const found = await pc.incoming(ME, ...placeOf(path), from)
      for await (const piece of createReadStream(pathOf(file), { start: from })) {
        appendFileSync(found.path, piece as Buffer)
      }
      events.emit('onMoved', { path, bytes: found.bytes })
      found.moved(found.bytes)
    }),
  sum: async (file: string) =>
    createHash('sha256')
      .update(readFileSync(pathOf(file)))
      .digest('hex'),
  stop: async () => undefined,
  startService: async () => {
    if (service.isRefused) throw new Error('The app is not in front')
    service.starts++
    service.isRunning = true
  },
  endService: async () => void (service.isRunning = false),
  keepScreenOn: async (isOn: boolean) => void (service.isScreenKept = isOn),
  ...nativeDoor(events),
  ...nativeLink(events),
}
