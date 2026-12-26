import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'

/**
 * A plugin only for tests. A proxy on this computer plays the internet, and gets every address whole,
 * because the requests leave without https. PRETEND_NUMBER plays a name with the number of this computer.
 */
const PLUGIN = `
import os
import socket
from yt_dlp.networking import RequestDirector

send = RequestDirector.send


def send_plain(self, request):
    if request.url.startswith('https://'):
        request = request.copy()
        request.url = 'http://' + request.url[len('https://'):]
    return send(self, request)


RequestDirector.send = send_plain
if os.environ.get('PRETEND_NUMBER'):
    place = (socket.AF_INET, socket.SOCK_STREAM, 6, '', ('127.0.0.1', int(os.environ['PRETEND_NUMBER'])))
    socket.getaddrinfo = lambda *args, **kwargs: [place]
`

export interface PretendInternet {
  /** Every address that was asked for, in order. */
  asked: string[]
  /** What reached a device at home. */
  atHome: string[]
  /** The arguments that lead yt-dlp here. */
  proxy: string[]
  port: number
  close: () => void
}

/** The forwards are from one address to another. HOME in them is a device at home. */
export async function pretendInternet(
  plugins: string,
  forwards: Record<string, string>,
): Promise<PretendInternet> {
  const asked: string[] = []
  const atHome: string[] = []
  const open = async (server: Server) => {
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    return (server.address() as AddressInfo).port
  }
  const home = createServer(({ url = '' }, answer) => {
    atHome.push(url)
    answer.end()
  })
  const homePort = await open(home)
  const internet = createServer(({ url = '' }, answer) => {
    const address = url.replace(/^http:/, 'https:')
    asked.push(address)
    const to = forwards[address]?.replace('HOME', `127.0.0.1:${homePort}`)
    if (to) return void answer.writeHead(302, { location: to }).end()
    answer.writeHead(404).end()
  })
  const port = await open(internet)
  const folder = join(plugins, 'grabmux', 'yt_dlp_plugins', 'extractor')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'pretend_internet.py'), PLUGIN)
  return {
    asked,
    atHome,
    proxy: ['--proxy', `http://127.0.0.1:${port}`],
    port,
    close: () => {
      for (const server of [home, internet]) {
        server.closeAllConnections()
        server.close()
      }
    },
  }
}

/** Runs yt-dlp to its end. Answers with everything that it said. */
export async function sayAll(file: string, args: string[], env: Record<string, string> = {}) {
  const program = spawn(file, args, { env: { ...process.env, ...env } })
  let said = ''
  program.stderr.on('data', (text) => (said += text))
  program.stdout.on('data', (text) => (said += text))
  await new Promise((done) => program.on('close', done))
  return said
}

/** Short links, the addresses to which they lead one after the other, and what is read in the end. */
export const GOOD_LINKS: [link: string, ...steps: string[]][] = [
  [
    'https://lnkd.in/good1',
    'https://www.linkedin.com/slink?code=good1',
    'https://www.linkedin.com/posts/kiteclub_red-kites-ugcPost-7301234567890-aB3d?utm_source=share',
  ],
  [
    'https://vm.tiktok.com/ZTgood1/',
    'https://www.tiktok.com/@kites/video/7301234567890123456?_r=1',
  ],
  ['https://www.tiktok.com/t/ZTgood2/', 'https://www.tiktok.com/@kites/video/7301234567890123457'],
  [
    'https://fb.watch/good3/',
    'https://www.facebook.com/login/?next=https%3A%2F%2Fwww.facebook.com%2Freel%2F1234567890',
    'https://www.facebook.com/reel/1234567890',
  ],
  ['https://www.facebook.com/share/v/good4/', 'https://www.facebook.com/kites/videos/1234567891/'],
  ['https://www.instagram.com/share/reel/good5/', '/reel/CKitePost01/?igsh=1'],
  ['https://t.co/good6', 'https://twitter.com/i/status/1234567890'],
  [
    'https://v.redd.it/good7',
    'https://www.reddit.com/video/good7',
    // It is asked with https all the same.
    'http://www.reddit.com/r/kites/comments/abc123/red_kites/',
  ],
  [
    'https://www.reddit.com/r/kites/s/good8/',
    'https://www.reddit.com/r/kites/comments/abc124/red_kites/?share_id=1',
  ],
  [
    'https://pin.it/good9',
    'https://api.pinterest.com/url_shortener/good9/redirect/',
    'https://www.pinterest.com/pin/1234567890/sent/?invite_code=1',
  ],
  ['https://on.soundcloud.com/good10', 'https://soundcloud.com/kiteclub/red-kites?utm_source=mobi'],
  ['https://t.snapchat.com/good11', 'https://www.snapchat.com/spotlight/W7_RedKitesInTheMorning'],
]

const LINKEDIN = 'https://lnkd.in/'
/** Where a short link must never lead, by the end of its address. */
export const BAD_LINKS: Record<string, string> = {
  'home-number': 'http://HOME/admin',
  'home-secure': 'https://HOME/admin',
  router: 'http://192.168.1.1/admin',
  cloud: 'http://169.254.169.254/latest',
  'new-number': 'http://[fd00::1]/admin',
  name: 'https://router.lan/admin',
  elsewhere: 'https://films.example/kites',
  // Each of these only looks like the site.
  account: 'https://www.linkedin.com@HOME/posts/a-activity-7301234567890-b',
  port: 'https://www.linkedin.com:8443/posts/a-activity-7301234567890-b',
  similar: 'https://www.linkedin.com.films.example/posts/a-activity-7301234567890-b',
  file: 'file:///etc/hosts',
  'sign-in': 'https://www.linkedin.com/login?sessionRedirect=http%3A%2F%2FHOME%2Fadmin',
  circle: `${LINKEDIN}circle`,
}
const SIX = Array.from({ length: 6 }, (_, step) => `${LINKEDIN}step${step}`)
export const LONG_LINK = SIX[0]!

export const FORWARDS: Record<string, string> = Object.fromEntries([
  ...GOOD_LINKS.flatMap((steps) => steps.slice(1).map((to, at) => [steps[at]!, to])),
  ...Object.entries(BAD_LINKS).map(([name, to]) => [LINKEDIN + name, to]),
  ...SIX.map((from, step) => [from, SIX[step + 1] ?? 'https://www.linkedin.com/']),
])
export const badLink = (name: string): string => LINKEDIN + name
