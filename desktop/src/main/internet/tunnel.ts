import { connect, isIPv6, type Socket } from 'node:net'
import { connect as connectSecurely } from 'node:tls'
import type { Proxy } from '@shared/facts/internet/proxy'
import { certificates } from './certificates'

const TIME_LIMIT_MS = 20_000

/** The proxy is the reason, and not the site behind it. */
export class ProxyError extends Error {
  constructor(readonly reason: 'no-proxy' | 'proxy-login') {
    super(reason === 'proxy-login' ? 'The proxy wants another name or password' : 'No proxy')
  }
}

export interface Path {
  proxy: Proxy | null
  onlyIPv4: boolean
}

const plainHost = (host: string) => host.replace(/^\[|\]$/g, '')

/** An open connection to this place, through the proxy if there is one. */
export async function openSocket(host: string, port: number, path: Path): Promise<Socket> {
  const { proxy, onlyIPv4 } = path
  if (!proxy) return open(host, port, onlyIPv4)
  const socket = await open(plainHost(proxy.host), proxy.port, onlyIPv4, proxy.kind === 'https')
    // Whatever it is, the site was not asked yet.
    .catch(() => Promise.reject(new ProxyError('no-proxy')))
  try {
    if (proxy.kind === 'socks5') await askSocks(socket, proxy, host, port)
    else await askHttp(socket, proxy, host, port)
    return socket
  } catch (error) {
    socket.destroy()
    throw error instanceof ProxyError ? error : new ProxyError('no-proxy')
  }
}

function open(host: string, port: number, onlyIPv4: boolean, isSecure = false): Promise<Socket> {
  const family = onlyIPv4 ? { family: 4 } : { autoSelectFamily: true }
  const socket = isSecure
    ? connectSecurely({ host, port, ...family, servername: host, ca: certificates() })
    : connect({ host, port, ...family })
  return new Promise((resolve, reject) => {
    const fail = (error: Error) => {
      socket.destroy()
      reject(error)
    }
    socket.setTimeout(TIME_LIMIT_MS, () => fail(new Error('timed out')))
    socket.once('error', fail)
    socket.once(isSecure ? 'secureConnect' : 'connect', () => {
      socket.off('error', fail)
      socket.setTimeout(0)
      resolve(socket)
    })
  })
}

/** The next bytes. "lengthOf" says how many belong together, once that is known. */
function receive(socket: Socket, lengthOf: (data: Buffer) => number | undefined): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    let data = Buffer.alloc(0)
    const end = (error?: Error) => {
      clearTimeout(timer)
      socket.off('readable', read).off('error', end).off('close', closed)
      if (error) reject(error)
    }
    const closed = () => end(new Error('The proxy ended the connection'))
    const timer = setTimeout(() => end(new Error('timed out')), TIME_LIMIT_MS)
    const read = () => {
      for (let more = socket.read() as Buffer | null; more; more = socket.read() as Buffer | null) {
        data = Buffer.concat([data, more])
        const length = lengthOf(data)
        if (length === undefined || data.length < length) continue
        end()
        // What comes after it is from the site already.
        if (data.length > length) socket.unshift(data.subarray(length))
        return resolve(data.subarray(0, length))
      }
    }
    socket.on('readable', read).on('error', end).on('close', closed)
    read()
  })
}

async function askHttp(socket: Socket, proxy: Proxy, host: string, port: number): Promise<void> {
  const place = `${isIPv6(host) ? `[${host}]` : host}:${port}`
  const login = Buffer.from(`${proxy.user}:${proxy.password}`).toString('base64')
  const hasLogin = proxy.user !== '' || proxy.password !== ''
  socket.write(
    [
      `CONNECT ${place} HTTP/1.1`,
      `Host: ${place}`,
      ...(hasLogin ? [`Proxy-Authorization: Basic ${login}`] : []),
      ...['', ''],
    ].join('\r\n'),
  )
  const answer = await receive(socket, (data) => {
    const end = data.indexOf('\r\n\r\n')
    return end < 0 ? undefined : end + 4
  })
  const [, status] = /^HTTP\/1\.\d (\d{3})/.exec(answer.toString('latin1')) ?? []
  if (status !== '200') throw new ProxyError(status === '407' ? 'proxy-login' : 'no-proxy')
}

/** RFC 1928 and RFC 1929. The proxy looks up the name of the site. */
async function askSocks(socket: Socket, proxy: Proxy, host: string, port: number): Promise<void> {
  const text = (value: string) => {
    const bytes = Buffer.from(value)
    return Buffer.concat([Buffer.from([bytes.length]), bytes])
  }
  const hasLogin = proxy.user !== '' || proxy.password !== ''
  socket.write(Buffer.from(hasLogin ? [5, 2, 0, 2] : [5, 1, 0]))
  const [version, method] = await receive(socket, () => 2)
  if (version !== 5) throw new ProxyError('no-proxy')
  if (method === 2) {
    socket.write(Buffer.concat([Buffer.from([1]), text(proxy.user), text(proxy.password)]))
    const [, refused] = await receive(socket, () => 2)
    if (refused !== 0) throw new ProxyError('proxy-login')
  } else if (method !== 0) throw new ProxyError('proxy-login')
  const place = Buffer.from([port >> 8, port & 255])
  socket.write(Buffer.concat([Buffer.from([5, 1, 0, 3]), text(host), place]))
  // Its own address follows, whose length depends on its kind.
  const answer = await receive(socket, (data) => {
    if (data.length < 5) return undefined
    return { 1: 10, 3: 7 + data[4]!, 4: 22 }[data[3]!] ?? 10
  })
  if (answer[1] !== 0) throw new ProxyError('no-proxy')
}
