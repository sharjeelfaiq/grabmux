import { createServer, request, type Server } from 'node:http'
import { connect, createServer as createRawServer, type AddressInfo, type Socket } from 'node:net'

export interface LocalProxy {
  port: number
  /** Where it was asked to go, like "127.0.0.1:5000". */
  asked: string[]
  /** The ports from which it goes to the sites, to tell its requests from others. */
  ports: Set<number>
  close: () => void
}

const opened = async (server: Pick<Server, 'listen' | 'address'>): Promise<number> => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return (server.address() as AddressInfo).port
}
/** Another place than this PC is only noted, so no test contacts a site. Port 1 refuses. */
const reached = (host: string, port: number, then: () => void) =>
  connect(host === '127.0.0.1' ? port : 1, '127.0.0.1', then)
/** A connection that breaks off is no reason to end the test. */
const join = (one: Socket, other: Socket) => {
  one.on('error', () => other.destroy()).pipe(other)
  other.on('error', () => one.destroy()).pipe(one)
}

/** Like the proxy of an office. "login" is "name:password". */
export async function httpProxy(login?: string): Promise<LocalProxy> {
  const asked: string[] = []
  const ports = new Set<number>()
  const wanted = login && `Basic ${Buffer.from(login).toString('base64')}`
  const isAllowed = (header: string | undefined) => !wanted || header === wanted
  const server = createServer((question, answer) => {
    const { url = '', method, headers } = question
    if (!isAllowed(headers['proxy-authorization'])) {
      return answer.writeHead(407, { 'Proxy-Authenticate': 'Basic realm="office"' }).end()
    }
    const to = new URL(url)
    asked.push(to.host)
    delete headers['proxy-authorization']
    const next = request(to, { method, headers, agent: false }, (found) => {
      answer.writeHead(found.statusCode ?? 502, found.headers)
      found.pipe(answer)
    })
    next.on('socket', (to) => to.once('connect', () => ports.add(to.localPort!)))
    next.on('error', () => answer.destroy())
    answer.on('close', () => next.destroy())
    question.pipe(next)
  })
  server.on('connect', ({ url = '', headers }, socket: Socket) => {
    if (!isAllowed(headers['proxy-authorization'])) {
      return socket.end(
        'HTTP/1.1 407 No\r\nProxy-Authenticate: Basic realm="office"\r\nContent-Length: 0\r\n\r\n',
      )
    }
    asked.push(url)
    const [host, port] = url.split(':')
    const site = reached(host!, Number(port), () => {
      ports.add(site.localPort!)
      socket.write('HTTP/1.1 200 Connected\r\n\r\n')
      join(socket, site)
    })
    site.on('error', () => socket.end('HTTP/1.1 502 No\r\n\r\n'))
  })
  const port = await opened(server)
  const close = () => {
    server.closeAllConnections()
    server.close()
  }
  return { port, asked, ports, close }
}

/** RFC 1928 and RFC 1929, for one login. */
export async function socksProxy(login: string): Promise<LocalProxy> {
  const asked: string[] = []
  const ports = new Set<number>()
  const sockets = new Set<Socket>()
  const server = createRawServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket)).on('error', () => undefined)
    let step: 'greeting' | 'login' | 'place' = 'greeting'
    const read = (data: Buffer) => {
      if (step === 'greeting') {
        step = 'login'
        const knowsLogin = data.subarray(2).includes(2)
        socket.write(Buffer.from([5, knowsLogin ? 2 : 255]))
        return knowsLogin ? undefined : socket.end()
      }
      if (step === 'login') {
        step = 'place'
        const user = data.subarray(2, 2 + data[1]!).toString()
        const isRight = login === `${user}:${data.subarray(3 + data[1]!).toString()}`
        socket.write(Buffer.from([1, isRight ? 0 : 1]))
        return isRight ? undefined : socket.end()
      }
      socket.off('data', read)
      const isName = data[3] === 3
      const host = isName
        ? data.subarray(5, 5 + data[4]!).toString()
        : data.subarray(4, 8).join('.')
      const port = data.readUInt16BE(isName ? 5 + data[4]! : 8)
      asked.push(`${host}:${port}`)
      const site = reached(host, port, () => {
        ports.add(site.localPort!)
        socket.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]))
        join(socket, site)
      })
      site.on('error', () => socket.end(Buffer.from([5, 5, 0, 1, 0, 0, 0, 0, 0, 0])))
    }
    socket.on('data', read)
  })
  const port = await opened(server as unknown as Server)
  const close = () => {
    for (const socket of sockets) socket.destroy()
    server.close()
  }
  return { port, asked, ports, close }
}
