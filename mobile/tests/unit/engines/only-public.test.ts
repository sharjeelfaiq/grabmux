import { ONLY_PUBLIC } from '@shared/backend/engines/additions/only-public'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// The real yt-dlp of the phone with a server in this test, which plays a device at home. Nothing on the
// internet is contacted. Windows has more of this in desktop/tests/engine/untested-sites.test.ts.
const run = hasYtDlp ? it : it.skip

const CHECK = `
import json, sys, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
sys.path.insert(0, sys.argv[1])
found = {}
exec(sys.argv[2], found)
from yt_dlp import YoutubeDL
seen = []

class Home(BaseHTTPRequestHandler):
    def do_GET(self):
        seen.append(self.path)
        self.send_response(200)
        self.end_headers()
    def log_message(self, *args):
        pass

server = HTTPServer(('127.0.0.1', 0), Home)
threading.Thread(target=server.serve_forever, daemon=True).start()
port = server.server_port

def ask(ydl, link):
    try:
        ydl.urlopen(link)
        return 'opened'
    except Exception as error:
        return str(error)

home = f'http://127.0.0.1:{port}'
# Without a proxy, or with one that is at home too.
options = {'quiet': True, **({'proxy': home} if sys.argv[5] == 'proxy' else {})}
before = ask(YoutubeDL({'quiet': True}), home + '/before')
ydl = YoutubeDL(options)
# As with --verbose, which makes one before the guard is there.
ydl._request_director
found['GrabmuxOnlyPublicPP'](ydl)
said = [ask(ydl, link.replace('PORT', str(port))) for link in sys.argv[6].split()]
numbers = {one: found['is_public'](one) for one in sys.argv[3].split()}
names = {one: found['is_public_name'](one) for one in sys.argv[4].split()}
handlers = sorted(ydl._request_director.handlers)
print(json.dumps([before, said, seen, numbers, names, handlers]))
`

const HOME = [
  ...['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1'],
  ...['0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', 'fe80::1%wlan0', 'fd00::1'],
  ...['::ffff:192.168.1.1', '64:ff9b::c0a8:101', '2002:c0a8:101::1'],
]
const PUBLIC = ['93.184.215.14', '2606:2800:21f:cb07:6820:80da:af6b:8b2c', '64:ff9b::5db8:d70e']
const NAMES = ['films.example', 'www.beef.cafe', 'a.b-c.example.']
const NO_NAMES = ['router', 'router.lan', 'nas.local', 'x.home.arpa', 'localhost', '192.168.1.1']

type Answer = [
  ...[string, string[], string[]],
  ...[Record<string, boolean>, Record<string, boolean>, string[]],
]
const ask = (how: 'direct' | 'proxy', ...links: string[]) => {
  const numbers = [...HOME, ...PUBLIC].join(' ')
  const names = [...NAMES, ...NO_NAMES].join(' ')
  return withYtDlp(CHECK, ONLY_PUBLIC, numbers, names, how, links.join(' ')) as Answer
}
const REFUSED = 'Grabmux opens only public addresses'

run('opens public addresses only', () => {
  const links = ['http://127.0.0.1:PORT/a', 'http://localhost:PORT/a']
  const [before, said, seen, numbers, names, handlers] = ask('direct', ...links)
  expect(before).toBe('opened')
  expect(said).toEqual([REFUSED, REFUSED])
  expect(seen).toEqual(['/before'])
  const all = (some: string[], value: boolean) =>
    Object.fromEntries(some.map((one) => [one, value]))
  expect(numbers).toEqual({ ...all(HOME, false), ...all(PUBLIC, true) })
  expect(names).toEqual({ ...all(NAMES, true), ...all(NO_NAMES, false) })
  for (const one of handlers) expect(['Requests', 'Urllib', 'Websockets']).toContain(one)
})

run('asks the proxy of the user for public names only', () => {
  const links = ['http://router.lan/a', 'http://192.168.1.1/a', 'https://10.0.0.1/a']
  const [, said, seen] = ask('proxy', ...links, 'http://films.example/a')
  expect(said).toEqual([REFUSED, REFUSED, REFUSED, 'opened'])
  expect(seen).toEqual(['/before', 'http://films.example/a'])
})
