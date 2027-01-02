import { FULL, Refused } from './door'
import type { ListeningSide } from './listening-side'

// What strangers can ask at the door, and what they are told. Each app only brings the bytes: the
// encryption, the headers and the files.

/** The same one each time if it is free, so a paired device finds this one without the code. */
export const USUAL_PORT = 47_653
/** For everybody who comes to the door. */
export const LIMITS = {
  connections: 24,
  /** From one address. */
  ofOne: 6,
  quietMs: 30_000,
  handshakeMs: 5000,
  /** The headers of a request, in bytes. */
  headers: 4096,
}
/** For a whole message of a paired phone, which has some megabytes at most. */
const MESSAGE_MS = 60_000

type Moved = (bytes: number) => void

/** One request, as the door of each app hands it over. */
export interface Asked {
  /** The fingerprint of the certificate that the other device has proved to own. */
  device: string | null
  /** The same for all requests that come over one connection. */
  connection: unknown
  method: string
  url: string
  /** What the other device says about the length of the body. */
  length: number | null
  /** The body as text. It is refused if it has more letters or takes longer. */
  read: (most: number, patienceMs: number) => Promise<string>
  /** Answers with the rest of a file, which has to be as large as was said. */
  give: (file: string, from: number, total: number, moved: Moved) => Promise<void>
  /** Adds the body to a file, and never more than was said. */
  take: (file: string, from: number, total: number, moved: Moved) => Promise<void>
  /** If an answer has begun already, this only ends the connection. */
  reply: (status: number, text?: string) => Promise<void>
  /** Ends the connection. */
  cut: () => void
}

const isFull = (error: unknown) => (error as { code?: unknown } | null)?.code === 'ENOSPC'

/** Answers everything that comes to the door of this side. */
export function answersOf(side: ListeningSide): (asked: Asked) => Promise<void> {
  const files = new OneFile()

  async function answer(asked: Asked): Promise<void> {
    const { device, method } = asked
    if (device === null) throw new Refused(403)
    const { pathname, searchParams } = new URL(asked.url, 'https://127.0.0.1')
    const [, call] = /^\/call\/([a-z-]{1,20})$/.exec(pathname) ?? []
    if (call && method === 'POST') {
      const patienceMs = side.isPaired(device) ? MESSAGE_MS : LIMITS.handshakeMs
      const input = parse(await asked.read(side.mostOf(device), patienceMs))
      // A broken piece may still be written, and the answer has to count all of it.
      if (call === 'have' && side.isPaired(device)) await files.end(asked)
      return asked.reply(200, JSON.stringify(await side.call(device, call, input)))
    }
    const [, item, file] = /^\/file\/(\d{1,3})\/(\d{1,4})$/.exec(pathname) ?? []
    const from = Number(searchParams.get('from') ?? 0)
    if (!side.isPaired(device)) throw new Refused(403)
    if (!file || !Number.isSafeInteger(from) || from < 0) throw new Refused(404)
    const place = [device, Number(item), Number(file)] as const
    if (method === 'GET') await files.run(asked, () => give(asked, place, from))
    else if (method === 'PUT') await files.run(asked, () => take(asked, place, from))
    else throw new Refused(404)
  }

  async function give(asked: Asked, place: Place, from: number): Promise<void> {
    const { file, bytes, moved } = side.outgoing(...place)
    if (from >= bytes) throw new Refused(404)
    await asked.give(file, from, bytes, moved)
  }

  async function take(asked: Asked, place: Place, from: number): Promise<void> {
    const { path, bytes, moved } = await side.incoming(...place, from)
    if (asked.length !== bytes - from) throw new Refused(413)
    await asked.take(path, from, bytes, moved)
    await asked.reply(200, '{}')
  }

  return (asked) =>
    answer(asked).catch((error: unknown) => {
      if (isFull(error)) side.noRoom()
      return asked.reply(isFull(error) ? FULL : error instanceof Refused ? error.status : 409)
    })
}

type Place = readonly [device: string, item: number, file: number]

/** After a lost connection, the phone asks again before this device has noticed that the old one is over. */
class OneFile {
  private running: { asked: Asked; over: Promise<unknown> } | undefined

  /** Ends the file before, and waits until nothing of it is written any more. */
  async end({ connection }: Asked): Promise<void> {
    const { running } = this
    // The next file may come over the same connection.
    if (running && running.asked.connection !== connection) running.asked.cut()
    await running?.over
  }

  async run(asked: Asked, work: () => Promise<void>): Promise<void> {
    const before = this.end(asked)
    let finish = () => {}
    const over = new Promise<void>((done) => (finish = done))
    const now = { asked, over }
    this.running = now
    await before
    try {
      await work()
    } finally {
      finish()
      if (this.running === now) this.running = undefined
    }
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Refused(400)
  }
}
