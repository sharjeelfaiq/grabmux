import { X509Certificate } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createServer } from 'node:https'
import type { AddressInfo, Socket } from 'node:net'
import { networkInterfaces } from 'node:os'
import { pipeline } from 'node:stream/promises'
import type { TLSSocket } from 'node:tls'
import { Refused, type Door } from '@shared/backend/send/door'
import type { PcSide } from '@shared/backend/send/pc-side'
import { isAtHome } from '@shared/send-address'
import { fingerprintOf, type Identity } from './certificate'

/** The same one each time if it is free, so a paired phone finds the PC without the code. */
const USUAL_PORT = 47_653
const MOST_CONNECTIONS = 24
const MOST_OF_ONE = 6
const QUIET_MS = 30_000
const HANDSHAKE_MS = 5000
const FULL = 507

/** Networks of programs on this PC, where no phone is. */
const VIRTUAL = /vethernet|virtual|vmware|wsl|hyper-v|docker|tap|tun|vpn|bluetooth/i

function homeAddresses(): string[] {
  const all = Object.entries(networkInterfaces()).flatMap(([name, found = []]) =>
    found
      .filter(
        ({ family, internal, address }) => family === 'IPv4' && !internal && isAtHome(address),
      )
      .map(({ address }) => ({ name, address })),
  )
  const real = all.filter(({ name }) => !VIRTUAL.test(name))
  return (real.length > 0 ? real : all).map(({ address }) => address).slice(0, 4)
}

interface DoorOptions {
  identity: () => Promise<Identity>
  /** Tests listen only on this computer. */
  test?: { host: string; port?: number }
}

/** Lets phones in while the user has sending open. Everything they ask is answered by the given side. */
export async function openDoor(side: PcSide, options: DoorOptions): Promise<Door> {
  const { key, cert } = await options.identity()
  const { test } = options
  const isAllowed = (address = '') => isAtHome(address) || (test && address === test.host)
  const server = createServer(
    {
      ...{ key, cert, minVersion: 'TLSv1.3', handshakeTimeout: HANDSHAKE_MS },
      // Any certificate is let in here, because the side knows its phones by their fingerprints.
      ...{ requestCert: true, rejectUnauthorized: false },
      ...{ headersTimeout: HANDSHAKE_MS, requestTimeout: 0, keepAliveTimeout: QUIET_MS },
      ...{ maxHeaderSize: 4096, connectionsCheckingInterval: 1000 },
    },
    (request, response) => void answer(request, response),
  )
  server.maxConnections = MOST_CONNECTIONS
  const sockets = new Map<Socket, string>()
  server.on('connection', (socket: Socket) => {
    const address = socket.remoteAddress ?? ''
    const others = [...sockets.values()].filter((other) => other === address)
    if (!isAllowed(address) || others.length >= MOST_OF_ONE) return socket.destroy()
    sockets.set(socket, address)
    socket.once('close', () => sockets.delete(socket))
    socket.setTimeout(QUIET_MS, () => socket.destroy())
  })
  server.on('tlsClientError', (_error, socket) => socket.destroy())
  const files = new OneFile()

  async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // Later it is null if the phone has gone.
    const socket = request.socket as TLSSocket
    try {
      const raw = socket.getPeerCertificate().raw as Buffer | undefined
      if (!raw) throw new Refused(403)
      const device = fingerprintOf(raw)
      const { pathname, searchParams } = new URL(request.url ?? '', 'https://pc')
      const [, call] = /^\/call\/([a-z-]{1,20})$/.exec(pathname) ?? []
      if (call && request.method === 'POST') {
        // The answer to a large file takes longer than any network is quiet.
        const input = parse(await textOf(request, side.mostOf(device)))
        socket.setTimeout(0)
        const reply = JSON.stringify(await side.call(device, call, input))
        socket.setTimeout(QUIET_MS)
        response.writeHead(200, { 'Content-Type': 'application/json' }).end(reply)
        return
      }
      const [, item, file] = /^\/file\/(\d{1,3})\/(\d{1,4})$/.exec(pathname) ?? []
      const from = Number(searchParams.get('from') ?? 0)
      if (!side.isPaired(device)) throw new Refused(403)
      if (!file || !Number.isSafeInteger(from) || from < 0) throw new Refused(404)
      const place = [device, Number(item), Number(file)] as const
      if (request.method === 'GET') await files.run(socket, () => give(place, from, response))
      else if (request.method === 'PUT') {
        await files.run(socket, () => take(place, from, request, response))
      } else throw new Refused(404)
    } catch (error) {
      if (isFull(error)) side.noRoom()
      const status = isFull(error) ? FULL : error instanceof Refused ? error.status : 409
      // What is still on its way is not wanted.
      if (response.headersSent) return void socket.destroy()
      response.writeHead(status, { Connection: 'close' }).end()
    }
  }

  async function give([device, item, file]: Place, from: number, response: ServerResponse) {
    const { file: path, bytes, moved } = side.outgoing(device, item, file)
    const { size } = await stat(path).catch(() => ({ size: -1 }))
    if (size !== bytes || from >= bytes) throw new Refused(404)
    response.writeHead(200, { 'Content-Length': bytes - from })
    const count = counting(from, bytes, moved)
    await pipeline(createReadStream(path, { start: from }), count, response)
  }

  async function take(
    [device, item, file]: Place,
    from: number,
    request: IncomingMessage,
    response: ServerResponse,
  ) {
    const { path, bytes, moved } = await side.incoming(device, item, file, from)
    if (Number(request.headers['content-length']) !== bytes - from) throw new Refused(413)
    const count = counting(from, bytes, moved)
    await pipeline(request, count, createWriteStream(path, { flags: 'a' }))
    response.writeHead(200).end('{}')
  }

  const port = await listen(server, test?.host ?? '0.0.0.0', test ? (test.port ?? 0) : USUAL_PORT)
  return {
    hosts: test ? ['192.168.0.1'] : homeAddresses(),
    port,
    pin: fingerprintOf(new X509Certificate(cert).raw),
    close: () =>
      new Promise((done) => {
        server.close(() => done())
        for (const socket of sockets.keys()) socket.destroy()
      }),
  }
}

type Place = readonly [device: string, item: number, file: number]

const isFull = (error: unknown) => (error as NodeJS.ErrnoException | null)?.code === 'ENOSPC'

/** Passes each piece on and tells how much there is now. More than announced ends it. */
const counting = (from: number, most: number, moved: (bytes: number) => void) =>
  async function* (source: AsyncIterable<Buffer>) {
    let bytes = from
    for await (const piece of source) {
      bytes += piece.length
      if (bytes > most) throw new Refused(413)
      yield piece
      moved(bytes)
    }
  }

/** After a lost connection, the phone asks again before Windows has noticed that the old one is over. */
class OneFile {
  private running: { end: () => void; over: Promise<unknown> } | undefined

  async run(socket: Socket, work: () => Promise<void>): Promise<void> {
    const before = this.running
    let finish = () => {}
    const over = new Promise<void>((done) => (finish = done))
    this.running = { end: () => socket.destroy(), over }
    before?.end()
    await before?.over
    try {
      await work()
    } finally {
      finish()
    }
  }
}

async function textOf(request: IncomingMessage, most: number): Promise<string> {
  const pieces: Buffer[] = []
  let length = 0
  for await (const piece of request as AsyncIterable<Buffer>) {
    length += piece.length
    if (length > most) throw new Refused(413)
    pieces.push(piece)
  }
  return Buffer.concat(pieces).toString()
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Refused(400)
  }
}

function listen(server: ReturnType<typeof createServer>, host: string, port: number) {
  return new Promise<number>((done, fail) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (port === 0 || !['EADDRINUSE', 'EACCES'].includes(error.code ?? '')) return fail(error)
      listen(server, host, 0).then(done, fail)
    })
    server.listen({ host, port, exclusive: true }, () =>
      done((server.address() as AddressInfo).port),
    )
  })
}
