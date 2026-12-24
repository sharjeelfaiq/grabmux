// Plays YouTube's media servers for the tests on the emulator, which finds this computer at
// 10.0.2.2. It has only the clips of tests/device/media.
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const media = join(import.meta.dirname, '../../tests/device/media')
/** /control?stalls=1 sends only the start of each file, and ?slow=1 sends it in small pieces. */
let control = new URLSearchParams()
let requests = []

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost')
  if (pathname === '/control') {
    control = searchParams
    requests = []
    return response.end('ok')
  }
  if (pathname === '/requests') return response.end(JSON.stringify(requests))
  if (!/^\/[a-z0-9]+\.(m4a|webm|mp4|srt)$/.test(pathname)) return response.writeHead(404).end()
  requests.push(`${pathname} ${request.headers.range ?? ''}`)
  const file = readFileSync(join(media, pathname))
  const start = Number(/bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0)
  if (start >= file.length) {
    return response.writeHead(416, { 'Content-Range': `bytes */${file.length}` }).end()
  }
  response.writeHead(request.headers.range ? 206 : 200, {
    'Content-Length': file.length - start,
    'Accept-Ranges': 'bytes',
    ...(request.headers.range && {
      'Content-Range': `bytes ${start}-${file.length - 1}/${file.length}`,
    }),
  })
  const body = file.subarray(start)
  if (control.has('stalls')) return response.write(body.subarray(0, 4096))
  if (!control.has('slow')) return response.end(body)
  let sent = 0
  const timer = setInterval(() => {
    response.write(body.subarray(sent, sent + 1024))
    sent += 1024
    if (sent < body.length) return
    clearInterval(timer)
    response.end()
  }, 1000)
  request.on('close', () => clearInterval(timer))
}).listen(8787, '127.0.0.1', () => console.log('The video server is ready'))
