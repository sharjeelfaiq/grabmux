/** Serves out/ with the addresses and headers of vercel.json, for the tests on this PC. */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { TEST_HOST, TEST_PORT, TEST_SERVER } from '../scripts/test-server.ts'

const website = path.join(import.meta.dirname, '..')
const out = path.join(website, 'out')
const { headers, redirects } = JSON.parse(
  await readFile(path.join(website, 'vercel.json'), 'utf8'),
) as {
  redirects: { source: string; destination: string; has?: unknown }[]
  headers: { source: string; headers: { key: string; value: string }[] }[]
}
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url!, TEST_SERVER)
  for (const { source, headers: list } of headers) {
    if (!new RegExp(`^${source}$`).test(pathname)) continue
    for (const { key, value } of list) {
      // A test on http:// must not be sent to https://.
      if (key === 'Strict-Transport-Security') continue
      response.setHeader(key, value.replace('; upgrade-insecure-requests', ''))
    }
  }
  const moved = redirects.find(({ source, has }) => !has && source === pathname)
  if (moved) {
    response.writeHead(308, { Location: moved.destination }).end()
    return
  }
  const name = pathname === '/' ? 'index.html' : pathname.slice(1)
  const file = path.join(out, path.extname(name) ? name : `${name}.html`)
  const isInside = file.startsWith(out + path.sep)
  const found = isInside ? await readFile(file).catch(() => null) : null
  response.statusCode = found ? 200 : 404
  const type = found ? TYPES[path.extname(file)] : TYPES['.html']
  // A kind of file that is missing above fails the test of the page that uses it (GM-431).
  if (!type) response.statusCode = 500
  response.setHeader('Content-Type', type ?? 'application/octet-stream')
  response.end(found ?? (await readFile(path.join(out, '404.html'))))
})
// Node closes a quiet connection after five seconds, maybe just when a browser sends its next request on it.
server.keepAliveTimeout = 10 * 60_000
server.listen(Number(process.env.PORT ?? TEST_PORT), TEST_HOST)
