// Plays YouTube's media servers for the tests on the emulator, which finds this computer at
// 10.0.2.2. It has only the clips of tests/device/media.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const media = join(import.meta.dirname, '../../tests/device/media')
/** /control?stalls=1 sends only the start of each file, and ?slow=1 sends it in small pieces, or
 * in pieces of as many bytes as the number says. ?stalls=9000 sends so many bytes. ?drops=2 breaks off
 * the next two connections. ?silent=1 sends half a file to the next one, and then nothing more. */
let control = new URLSearchParams()
let drops = 0
let silent = 0
let requests = []

const next = join(import.meta.dirname, '../../dist/grabmux-test-next.apk')
function nextRelease() {
  const file = readFileSync(next)
  const tag = 'android-99.0.0'
  const name = 'Grabmux-99.0.0.apk'
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    assets: [
      {
        name,
        size: file.length,
        digest: `sha256:${createHash('sha256').update(file).digest('hex')}`,
        browser_download_url: `https://github.com/sharjeelfaiq/grabmux/releases/download/${tag}/${name}`,
      },
    ],
  }
}

/** GitHub refuses many questions without an account from one address, and here many share one. */
async function askGitHub(path, response) {
  const token = process.env.GITHUB_TOKEN
  const answer = await fetch(`https://api.github.com${path}`, {
    headers: { 'User-Agent': 'Grabmux', ...(token && { Authorization: `Bearer ${token}` }) },
  })
  response.writeHead(answer.status).end(await answer.text())
}

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost')
  if (pathname === '/control') {
    control = searchParams
    drops = Number(control.get('drops'))
    silent = Number(control.get('silent'))
    requests = []
    return response.end('ok')
  }
  // A newer version of the app, as GitHub would offer it.
  if (pathname === '/releases') return response.end(JSON.stringify([nextRelease()]))
  if (pathname.startsWith('/github/repos/')) {
    return askGitHub(pathname.slice('/github'.length), response).catch(() =>
      response.writeHead(502).end(),
    )
  }
  if (pathname === '/next.apk') return response.end(readFileSync(next))
  if (pathname === '/requests') return response.end(JSON.stringify(requests))
  if (!/^\/[a-z0-9-]+\.(m4a|webm|mp4|srt|webp)$/.test(pathname))
    return response.writeHead(404).end()
  requests.push(`${pathname} ${request.headers.range ?? ''}`)
  const file = readFileSync(join(media, pathname))
  const start = Number(/bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0)
  if (start >= file.length) {
    return response.writeHead(416, { 'Content-Range': `bytes */${file.length}` }).end()
  }
  response.writeHead(request.headers.range ? 206 : 200, {
    'Content-Length': file.length - start,
    ...(pathname.endsWith('.webp') && { 'Content-Type': 'image/webp' }),
    'Accept-Ranges': 'bytes',
    ...(request.headers.range && {
      'Content-Range': `bytes ${start}-${file.length - 1}/${file.length}`,
    }),
  })
  const body = file.subarray(start)
  // The preview picture can come at any time, and would use up a drop that a test counts. A slow one would be given up.
  if (pathname.endsWith('.webp')) return response.end(body)
  const most = Number(control.get('stalls')) > 1 ? Number(control.get('stalls')) : 4096
  if (control.has('stalls')) return response.write(body.subarray(0, most))
  // Nor does the text of a video that an earlier test has saved. Grabmux reads it behind everything else.
  if (drops > 0 && !pathname.endsWith('.srt')) {
    drops--
    return response.write(body.subarray(0, 2048), () => setTimeout(() => response.destroy(), 50))
  }
  if (silent > 0 && !pathname.endsWith('.srt')) {
    silent--
    return response.write(body.subarray(0, body.length >> 1))
  }
  if (!control.has('slow')) return response.end(body)
  const piece = Number(control.get('slow')) > 1 ? Number(control.get('slow')) : 1024
  let sent = 0
  const timer = setInterval(() => {
    response.write(body.subarray(sent, sent + piece))
    sent += piece
    if (sent < body.length) return
    clearInterval(timer)
    response.end()
  }, 1000)
  request.on('close', () => clearInterval(timer))
}).listen(8787, '127.0.0.1', () => console.log('The video server is ready'))
