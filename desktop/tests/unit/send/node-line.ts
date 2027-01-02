import { X509Certificate } from 'node:crypto'
import { appendFileSync, createReadStream } from 'node:fs'
import { Agent, request, type RequestOptions } from 'node:https'
import type { TLSSocket } from 'node:tls'
import { LineError, type Line, type Place } from '@shared/backend/send/line'
import { fingerprintOf, type Identity } from '../../../src/main/send/certificate'

// The way of a device that calls, for tests on a computer. mobile/scripts/emulator/stranger-tests.mjs uses it too, so
// nothing here may need Vitest or a package of the Windows app.

export const HERE = '127.0.0.1'
const pinOf = ({ cert }: Identity) => fingerprintOf(new X509Certificate(cert).raw)

/** What Sending.kt does on a phone. The address of the PC is always this computer. */
export function nodeLine(identity: Identity, hooks: { cutAfter?: number } = {}): Line {
  const running = new Set<{ destroy: () => void }>()
  // Like OkHttp, which uses a connection for more than one call.
  const agent = new Agent({ keepAlive: true })
  const send = (to: Place, options: RequestOptions, body?: string | NodeJS.ReadableStream) =>
    new Promise<import('node:http').IncomingMessage>((done, fail) => {
      const lost = () => fail(new LineError(null))
      const asking = request(
        {
          ...{ host: HERE, port: to.port, agent, rejectUnauthorized: false },
          ...{ key: identity.key, cert: identity.cert, ...options },
        },
        (response) => {
          if (response.statusCode === 200) return done(response)
          response.resume()
          fail(new LineError(response.statusCode ?? null))
        },
      )
      running.add(asking)
      asking.on('error', lost).on('close', () => running.delete(asking))
      asking.on('socket', (socket) => {
        const secure = socket as TLSSocket
        const check = () => {
          // A session that goes on was checked when it began.
          if (secure.isSessionReused()) return
          if (fingerprintOf(secure.getPeerCertificate().raw) !== to.pin) asking.destroy()
        }
        if (!asking.reusedSocket) secure.once('secureConnect', check)
      })
      if (typeof body === 'string' || !body) asking.end(body)
      else body.on('error', lost).pipe(asking)
    })
  return {
    me: () => Promise.resolve(pinOf(identity)),
    call: async (to, name, text) => {
      const response = await send(to, { method: 'POST', path: `/call/${name}` }, text)
      let reply = ''
      for await (const piece of response) reply += String(piece)
      return reply
    },
    get: async (to, path, { file, from, moved }) => {
      const response = await send(to, { path: `/file/${path}?from=${from}` })
      let bytes = from
      try {
        for await (const piece of response as AsyncIterable<Buffer>) {
          appendFileSync(file, piece)
          moved((bytes += piece.length))
          if (hooks.cutAfter && bytes > hooks.cutAfter) {
            delete hooks.cutAfter
            response.destroy()
          }
        }
      } catch {
        throw new LineError(null)
      }
    },
    put: async (to, path, { file, from, total, moved }) => {
      let bytes = from
      const source = createReadStream(file, { start: from }).on('data', (piece) => {
        moved((bytes += piece.length))
        if (!hooks.cutAfter || bytes < hooks.cutAfter) return
        delete hooks.cutAfter
        for (const one of running) one.destroy()
      })
      const headers = { 'Content-Length': total - from }
      await send(to, { method: 'PUT', path: `/file/${path}?from=${from}`, headers }, source)
    },
    stop: () => {
      running.forEach((one) => one.destroy())
      agent.destroy()
    },
  }
}
