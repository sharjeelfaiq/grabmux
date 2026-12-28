import { request as plain, type ClientRequest, type IncomingMessage } from 'node:http'
import { request as secure, type RequestOptions } from 'node:https'
import { isIP } from 'node:net'
import { Readable } from 'node:stream'
import type { ReadableStream } from 'node:stream/web'
import { connect as connectSecurely } from 'node:tls'
import type { Fetch } from '@shared/backend/engines/releases'
import { certificates } from './certificates'
import { openSocket, type Path } from './tunnel'

const MOST_REDIRECTS = 5

/** Like request() of Node.js, but on the way that the user chose. */
export function ownRequest(
  path: Path,
  options: RequestOptions,
  callback: (answer: IncomingMessage) => void,
): ClientRequest {
  const isPlain = options.protocol === 'http:'
  const host = (options.hostname ?? options.host ?? '').replace(/^\[|\]$/g, '')
  const port = Number(options.port || (isPlain ? 80 : 443))
  const createConnection: RequestOptions['createConnection'] = (_options, done) => {
    openSocket(host, port, path).then(
      (socket) => {
        if (isPlain) return done(null, socket)
        const servername = isIP(host) ? undefined : host
        done(null, connectSecurely({ socket, servername, host, ca: certificates() }))
      },
      (error: Error) => done(error, undefined as never),
    )
    return undefined
  }
  return (isPlain ? plain : secure)({ ...options, agent: undefined, createConnection }, callback)
}

const headersOf = ({ headers }: IncomingMessage): [string, string][] =>
  Object.entries(headers).flatMap(([name, value]) =>
    [value ?? []].flat().map((one): [string, string] => [name, one]),
  )
/** These have no content, and Response accepts none for them. */
const isEmpty = (status: number) => [204, 205, 304].includes(status)

/** Like fetch(), as far as Grabmux needs it: it reads addresses and follows redirects. */
export const createOwnFetch =
  (path: () => Path): Fetch =>
  async (address, init = {}) => {
    let url = new URL(address)
    for (let redirects = 0; redirects <= MOST_REDIRECTS; redirects++) {
      const headers = Object.fromEntries(new Headers(init.headers))
      const answer = await new Promise<IncomingMessage>((resolve, reject) => {
        const { protocol, hostname, port, pathname, search } = url
        const to = { protocol, hostname, port, path: pathname + search, headers }
        const { signal } = init
        ownRequest(
          path(),
          { ...to, method: init.method ?? 'GET', ...(signal && { signal }) },
          resolve,
        )
          .on('error', reject)
          .end()
      })
      const status = answer.statusCode ?? 0
      const { location } = answer.headers
      if (status < 300 || status >= 400 || !location) {
        const body = isEmpty(status) ? null : (Readable.toWeb(answer) as ReadableStream)
        if (!body) answer.resume()
        return new Response(body as ConstructorParameters<typeof Response>[0], {
          status,
          headers: headersOf(answer),
        })
      }
      answer.resume()
      url = new URL(location, url)
    }
    throw new Error('Too many redirects')
  }
