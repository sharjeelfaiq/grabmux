import engine from '../../modules/grabmux-engine'
import { videoInfo } from '../video-info'
import { check, same, test, until } from './harness'
import { saveTimed, withOwnServer } from './own-server'

const SITE = 8811
const OFFICE = 8812
const SOCKS = 8813
const NOBODY = 8814
const LOCAL = `http://127.0.0.1:${SITE}`

/**
 * A site that answers only through one of the two proxies, which want a name and a password. Only
 * READY is there for everybody, to see that the servers have started.
 */
const SERVERS = `
import base64, http.server, select, socket, socketserver, threading

LOGIN = b'eva:p@ss:word'
through = set()

class Site(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/ready':
            return self.send_error(200)
        if self.client_address[1] not in through:
            return self.send_error(403)
        super().do_GET()
    do_HEAD = do_GET

def connect(host, port):
    site = socket.socket()
    site.bind(('127.0.0.1', 0))
    through.add(site.getsockname()[1])
    site.connect((host, port))
    return site

def join(one, other):
    while True:
        for ready in select.select([one, other], [], [])[0]:
            data = ready.recv(65536)
            if not data:
                return
            (other if ready is one else one).sendall(data)

class Office(socketserver.StreamRequestHandler):
    def handle(self):
        first = self.rfile.readline().decode().split()
        if not first:
            return
        headers = {}
        while (line := self.rfile.readline().decode().strip()):
            name, _, value = line.partition(':')
            headers[name.lower()] = value.strip()
        if headers.pop('proxy-authorization', '') != 'Basic ' + base64.b64encode(LOGIN).decode():
            return self.wfile.write(b'HTTP/1.1 407 No\\r\\nProxy-Authenticate: Basic realm="office"\\r\\nContent-Length: 0\\r\\nConnection: close\\r\\n\\r\\n')
        method, url, _ = first
        site = connect('127.0.0.1', ${SITE})
        with site:
            if method == 'CONNECT':
                self.wfile.write(b'HTTP/1.1 200 OK\\r\\n\\r\\n')
                return join(self.connection, site)
            headers['connection'] = 'close'
            path = '/' + url.split('/', 3)[3]
            lines = [f'{method} {path} HTTP/1.1', *(f'{name}: {value}' for name, value in headers.items()), '', '']
            site.sendall('\\r\\n'.join(lines).encode())
            while (data := site.recv(65536)):
                self.wfile.write(data)

class Socks(socketserver.StreamRequestHandler):
    def handle(self):
        _, count = self.rfile.read(2)
        if 2 not in self.rfile.read(count):
            return self.wfile.write(b'\\x05\\xff')
        self.wfile.write(b'\\x05\\x02')
        _, length = self.rfile.read(2)
        user = self.rfile.read(length)
        password = self.rfile.read(self.rfile.read(1)[0])
        isRight = user + b':' + password == LOGIN
        self.wfile.write(b'\\x01\\x00' if isRight else b'\\x01\\x01')
        if not isRight:
            return
        kind = self.rfile.read(4)[3]
        self.rfile.read(self.rfile.read(1)[0] if kind == 3 else 4)
        port = int.from_bytes(self.rfile.read(2), 'big')
        site = connect('127.0.0.1', port)
        with site:
            self.wfile.write(b'\\x05\\x00\\x00\\x01' + bytes(6))
            join(self.connection, site)

class Threads(socketserver.ThreadingTCPServer):
    allow_reuse_address = daemon_threads = True
    def handle_error(self, *_):
        pass

for port, handler in ((${OFFICE}, Office), (${SOCKS}, Socks)):
    threading.Thread(target=Threads(('127.0.0.1', port), handler).serve_forever, daemon=True).start()
Threads(('127.0.0.1', ${SITE}), Site).serve_forever()
`

const READY = `${LOCAL}/ready`
const FILE = `${LOCAL}/h264.mp4`
const usual = videoInfo(LOCAL)
const info = {
  ...{ ...usual, subtitles: {} },
  formats: usual.formats.filter(({ url }) => /h264|aac/.test(url)),
}
const servers = { make: ['-i', 'aac.m4a', '-c', 'copy', 'other.m4a'], serve: ['-c', SERVERS], info }

for (const [kind, port] of [
  ['http', OFFICE],
  ['socks5', SOCKS],
] as const) {
  test(`goes through a proxy of the kind ${kind} for everything`, async () => {
    await withOwnServer({ name: `proxy-${kind}`, ...servers }, async (client) => {
      const typed = { address: `${kind}://127.0.0.1:${port}`, user: 'eva' }
      try {
        // The site opens its port after the two proxies, so all three are there then.
        await until(async () => (await engine.reach(READY)) === 'yes', 'The start of the servers')
        same(await engine.reach(FILE), 'no', 'Without the proxy')
        const wrong = await client.saveProxy({ ...typed, password: 'wrong' })
        same(wrong.problem, null, 'Saving the proxy')
        same(await engine.reach(FILE), 'proxy-login', 'A wrong password')
        await client.saveProxy({ ...typed, password: 'p@ss:word' })
        same(await engine.reach(FILE), 'yes', 'With the proxy')

        // Pictures and the look for updates, the download of an update, and yt-dlp.
        same((await fetch(FILE)).status, 200, 'A request of the app')
        const target = `${engine.folders().cache}/through-${kind}.mp4`
        await engine.download(FILE, target, 1e6)
        check((await engine.stat(target))?.size, 'Nothing was downloaded')
        await engine.remove(target)
        const { bytes } = await saveTimed(client)
        check(bytes > 0, 'The video is empty')

        // Nothing listens there.
        await client.saveProxy({
          ...typed,
          address: `${kind}://127.0.0.1:${NOBODY}`,
          password: null,
        })
        same(await engine.reach(FILE), 'no-proxy', 'A proxy that is not there')

        // It speaks no TLS, so this shows that the app asks for it.
        await client.saveProxy({ ...typed, address: `https://127.0.0.1:${port}`, password: null })
        same(await engine.reach(FILE), 'no-proxy', 'A proxy without TLS')
        await client.setSettings({ proxy: 'none', onlyIPv4: true })
        same(await engine.reach(FILE), 'no', 'After the choice of no proxy')
      } finally {
        await client.setSettings({ onlyIPv4: false })
        await client.deleteProxy()
      }
    })
  })
}
