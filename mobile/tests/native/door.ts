import type { EventEmitter } from 'node:events'
import { appendFileSync, readFileSync, statSync } from 'node:fs'
import { LineError, type Line } from '@shared/backend/send/line'
import type { AskedEvent } from '../../modules/grabmux-engine/sending'
import { phone } from './engine'

// Door.kt for tests on this computer, and a device that calls. There is no network between them: a program
// on the computer tries the real door in scripts/emulator/stranger-tests.mjs.

interface Answer {
  status: number
  body: Buffer
}
interface Waiting {
  body: Buffer
  done: (answer: Answer) => void
  fail: () => void
}

/** The way through Android to the phone that listens. */
export const door = {
  /** The addresses of the phone in its Wi-Fi. */
  hosts: ['192.168.0.7'],
  /** Where it listens now. */
  places: [] as string[],
  port: null as number | null,
  isKept: false,
  /** Android writes nothing more. */
  isFull: false,
  /** The user is in another app, and the door is still kept open. */
  stayAway: () => void events?.emit('onAway'),
  /** Addresses at which Android lets nobody listen. */
  closed: [] as string[],
  /** The user goes away, and Android closes the door. Coming back tells the app. */
  putAway: () => shut(),
  comeBack: () => void events?.emit('onShut'),
}

let events: EventEmitter | undefined
let numbers = 0
const waiting = new Map<number, Waiting>()

function shut() {
  door.port = null
  door.places = []
  for (const { fail } of waiting.values()) fail()
  waiting.clear()
}

const refused = (code: string) => Object.assign(new Error('Refused'), { code })
function askedFor(id: number): Waiting {
  const found = waiting.get(id)
  if (!found) throw refused('LINE_0')
  return found
}
/** A saved file has an address of Android. */
const pathOf = (file: string) => phone.pathOf(file)

export const nativeDoor = (told: EventEmitter) => {
  events = told
  const answer = (id: number, status: number, body: Buffer) => {
    askedFor(id).done({ status, body })
    waiting.delete(id)
  }
  const moved = (id: number, bytes: number) =>
    void told.emit('onMoved', { path: `asked/${id}`, bytes })
  return {
    wifiHosts: async () => door.hosts,
    listen: async (places: string[], port: number) => {
      if (places.some((place) => door.closed.includes(place))) throw refused('NO_PLACE')
      Object.assign(door, { places, port, isKept: false })
      return port
    },
    moveDoor: async (from: string, to: string) => {
      if (!door.places.includes(from)) throw refused('NO_PLACE')
      door.places = door.places.map((place) => (place === from ? to : place))
    },
    readAsked: async (id: number, most: number) => {
      const { body } = askedFor(id)
      if (body.length > most) throw refused('LINE_413')
      return body.toString()
    },
    giveFile: async (id: number, file: string, from: number, total: number) => {
      if (statSync(pathOf(file)).size !== total) throw refused('LINE_404')
      moved(id, total)
      answer(id, 200, readFileSync(pathOf(file)).subarray(from))
    },
    takeFile: async (id: number, file: string, _from: number, total: number) => {
      if (door.isFull) throw refused('NOT_WRITTEN')
      appendFileSync(file, askedFor(id).body)
      moved(id, total)
    },
    reply: async (id: number, status: number, text: string) =>
      answer(id, status, Buffer.from(text)),
    cutAsked: async (id: number) => {
      askedFor(id).fail()
      waiting.delete(id)
    },
    keepOpen: async (isWanted: boolean) => void (door.isKept = isWanted),
    stopListening: async () => shut(),
  }
}

/** What a device with this certificate asks at the door, and what it is answered. */
export function ask(
  device: string,
  method: string,
  url: string,
  body = Buffer.alloc(0),
): Promise<Answer> {
  return new Promise((done, fail) => {
    if (door.port === null) return fail(new LineError(null))
    const id = ++numbers
    waiting.set(id, { body, done, fail: () => fail(new LineError(null)) })
    const asked: AskedEvent = { id, connection: 1, device, method, url, length: body.length }
    events?.emit('onAsked', asked)
  })
}

/** How another phone reaches the door. */
export function lineOf(device: string): Line {
  const good = async (work: Promise<Answer>) => {
    const { status, body } = await work
    if (status !== 200) throw new LineError(status)
    return body
  }
  const at = ({ host, port }: { host: string; port: number }) => {
    if (!door.places.includes(host) || port !== door.port) throw new LineError(null)
  }
  return {
    me: () => Promise.resolve(device),
    call: async (to, name, text) => {
      at(to)
      return String(await good(ask(device, 'POST', `/call/${name}`, Buffer.from(text))))
    },
    get: async (to, path, { file, from, total, moved }) => {
      at(to)
      appendFileSync(file, await good(ask(device, 'GET', `/file/${path}?from=${from}`)))
      moved(total)
    },
    put: async (to, path, { file, from, total, moved }) => {
      at(to)
      const rest = readFileSync(pathOf(file.split('#')[0]!)).subarray(from)
      await good(ask(device, 'PUT', `/file/${path}?from=${from}`, rest))
      moved(total)
    },
    stop: () => undefined,
  }
}
