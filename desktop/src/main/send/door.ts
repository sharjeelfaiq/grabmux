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
import { answersOf, LIMITS, USUAL_PORT, type Asked } from '@shared/backend/send/door-answers'
import type { ListeningSide } from '@shared/backend/send/listening-side'
import { isAtHome } from '@shared/facts/send/send-address'
import { fingerprintOf, type Identity } from './certificate'

const JSON_TEXT = { 'Content-Type': 'application/json' }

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
  /** Tests listen only on this computer. They can replace the time limits. */
  test?: { host: string; port?: number; patienceMs?: number }
}

/** Lets phones in while the user has sending open. Everything they ask is answered by the given side. */
export async function openDoor(side: ListeningSide, options: DoorOptions): Promise<Door> {
  const { key, cert } = await options.identity()
  const { test } = options
  const quietMs = test?.patienceMs ?? LIMITS.quietMs
  const answer = answersOf(side)
  const isAllowed = (address = '') => isAtHome(address) || (test && address === test.host)
  const server = createServer(
    {
      ...{ key, cert, minVersion: 'TLSv1.3', handshakeTimeout: LIMITS.handshakeMs },
      // Any certificate is let in here, because the side knows its phones by their fingerprints.
      ...{ requestCert: true, rejectUnauthorized: false },
      ...{ headersTimeout: LIMITS.handshakeMs, requestTimeout: 0, keepAliveTimeout: quietMs },
      ...{ maxHeaderSize: LIMITS.headers, connectionsCheckingInterval: 1000 },
    },
    (request, response) => void answer(askedBy(request, response)),
  )
  server.maxConnections = LIMITS.connections
  const sockets = new Map<Socket, string>()
  server.on('connection', (socket: Socket) => {
    const address = socket.remoteAddress ?? ''
    const others = [...sockets.values()].filter((other) => other === address)
    if (!isAllowed(address) || others.length >= LIMITS.ofOne) return socket.destroy()
    sockets.set(socket, address)
    socket.once('close', () => sockets.delete(socket))
    socket.setTimeout(quietMs, () => socket.destroy())
  })
  // From then on, only the timer of the encrypted connection counts. The one below hears nothing of it.
  server.timeout = quietMs
  server.on('secureConnection', ({ remoteAddress, remotePort }) => {
    for (const socket of sockets.keys()) {
      if (socket.remotePort === remotePort && socket.remoteAddress === remoteAddress) {
        socket.setTimeout(0)
      }
    }
  })
  server.on('tlsClientError', (_error, socket) => socket.destroy())

  function askedBy(request: IncomingMessage, response: ServerResponse): Asked {
    // Later it is null if the phone has gone.
    const socket = request.socket as TLSSocket
    const certificate = socket.getPeerCertificate() as { raw?: Buffer } | null
    const length = request.headers['content-length']
    return {
      device: certificate?.raw ? fingerprintOf(certificate.raw) : null,
      connection: socket,
      method: request.method ?? '',
      url: request.url ?? '',
      length: length === undefined ? null : Number(length),
      read: async (most, patienceMs) => {
        const text = await textOf(request, most, test?.patienceMs ?? patienceMs)
        // The answer to a large file takes longer than any network is quiet.
        socket.setTimeout(0)
        return text
      },
      give: async (file, from, total, moved) => {
        const { size } = await stat(file).catch(() => ({ size: -1 }))
        if (size !== total) throw new Refused(404)
        response.writeHead(200, { 'Content-Length': total - from })
        const count = counting(from, total, moved)
        await pipeline(createReadStream(file, { start: from }), count, response)
      },
      take: async (file, from, total, moved) => {
        const count = counting(from, total, moved)
        await pipeline(request, count, createWriteStream(file, { flags: 'a' }))
      },
      reply: async (status, text) => {
        if (response.headersSent) return void socket.destroy()
        socket.setTimeout(quietMs)
        // What is still on its way after an error is not wanted.
        const headers = status === 200 ? JSON_TEXT : { Connection: 'close' }
        response.writeHead(status, headers).end(text)
      },
      cut: () => socket.destroy(),
    }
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

async function textOf(request: IncomingMessage, most: number, patienceMs: number) {
  const pieces: Buffer[] = []
  let length = 0
  // Also someone who sends a letter each second has to come to an end.
  const timer = setTimeout(() => request.destroy(), patienceMs)
  try {
    for await (const piece of request as AsyncIterable<Buffer>) {
      length += piece.length
      if (length > most) throw new Refused(413)
      pieces.push(piece)
    }
  } finally {
    clearTimeout(timer)
  }
  return Buffer.concat(pieces).toString()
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
